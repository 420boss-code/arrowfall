// Builds the map from WorldLayout: the ground mesh and its blocky colour texture, the forest (drawn
// with GPU instancing, in 50 m chunks so whole chunks are culled), field grass, rocks, logs and
// colliders. Trees and bushes use the web game's models from Resources/Models when glTFast has
// imported them, and simple cones and spheres otherwise.
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Arrowfall
{
    public class WorldBuilder : MonoBehaviour
    {
        const float ChunkSize = 50f;
        public WorldLayout Layout { get; private set; }

        // one instanced draw: a mesh's submesh with its material, and the matrices of every copy in a chunk
        class Batch { public Mesh mesh; public int sub; public Material mat; public Bounds bounds; public bool shadows; public readonly List<Matrix4x4> list = new List<Matrix4x4>(); public Matrix4x4[][] arrays; }
        readonly Dictionary<(Mesh, int, Material, int), Batch> batches = new Dictionary<(Mesh, int, Material, int), Batch>();

        // a model's parts, relative to its own root, plus its size
        class Model { public readonly List<(Mesh mesh, Material[] mats, Matrix4x4 local)> parts = new List<(Mesh, Material[], Matrix4x4)>(); public Bounds bounds; }

        public void Build(WorldLayout layout)
        {
            Layout = layout;
            BuildGround();
            var pine = LoadModel("pine_1") ?? FallbackPine();
            var broad = LoadModel("broadleaf_1") ?? FallbackBroadleaf();
            var bush = LoadModel("bush_1") ?? FallbackBush();
            var colliders = new GameObject("Tree colliders").transform;
            colliders.SetParent(transform, false);
            foreach (var t in layout.Trees)
            {
                var model = t.pine ? pine : broad;
                float H = (t.canopyY - t.y) + t.canopyH * (t.pine ? 1f : 0.5f);
                float bh = model.bounds.size.y, w = Mathf.Max(model.bounds.size.x, model.bounds.size.z) / bh;
                float sh = Mathf.Min(1.5f * H, Mathf.Max(0.6f * H, t.canopyW / w));
                AddModel(model, new Vector3(t.x, t.y - 0.15f, t.z), t.rot, new Vector3(sh / bh, H / bh, sh / bh), true);
                AddTreeCollider(colliders, t);
            }
            foreach (var b in layout.Bushes)
            {
                float bh = bush.bounds.size.y, bw = Mathf.Max(bush.bounds.size.x, bush.bounds.size.z);
                float h = b.h * 1.25f, w = b.r * 2.1f;
                AddModel(bush, new Vector3(b.x, b.y - 0.05f, b.z), b.rot, new Vector3(w / bw, h / bh, w / bw), false);
            }
            BuildGrass();
            BuildRocksAndLogs();
            foreach (var bt in batches.Values) Finish(bt);
        }

        // ---------------------------------------------------------------- ground
        void BuildGround()
        {
            const int seg = 150;
            float size = WorldLayout.Size, half = size / 2;
            var verts = new Vector3[(seg + 1) * (seg + 1)];
            var uvs = new Vector2[verts.Length];
            for (int j = 0, k = 0; j <= seg; j++)
                for (int i = 0; i <= seg; i++, k++)
                {
                    float x = -half + size * i / seg, z = -half + size * j / seg;
                    verts[k] = new Vector3(x, Layout.Height(x, z), z);
                    uvs[k] = new Vector2((float)i / seg, (float)j / seg);
                }
            var tris = new int[seg * seg * 6];
            for (int j = 0, t = 0; j < seg; j++)
                for (int i = 0; i < seg; i++)
                {
                    int a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
                    tris[t++] = a; tris[t++] = c; tris[t++] = b;
                    tris[t++] = b; tris[t++] = c; tris[t++] = d;
                }
            var mesh = new Mesh { name = "Ground", indexFormat = IndexFormat.UInt32, vertices = verts, uv = uvs, triangles = tris };
            mesh.RecalculateNormals(); mesh.RecalculateBounds();
            var go = new GameObject("Ground");
            go.transform.SetParent(transform, false);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            go.AddComponent<MeshRenderer>().sharedMaterial = Look.Mat(Color.white, 0.05f, GroundTexture());
            go.AddComponent<MeshCollider>().sharedMesh = mesh;
        }

        // 4 pixels a metre: field greens fading into the brown forest floor, speckled like the web game
        Texture2D GroundTexture()
        {
            const int N = 1200;
            float size = WorldLayout.Size, half = size / 2;
            var px = new Color32[N * N];
            Color grass = Look.Hex("#6c9a3c"), grass2 = Look.Hex("#87ad48"), floor = Look.Hex("#5c5134"), floor2 = Look.Hex("#4b5a2e");
            var r = new Mulberry32(47);
            for (int j = 0; j < N; j++)
                for (int i = 0; i < N; i++)
                {
                    double x = -half + size * (i + 0.5) / N, z = -half + size * (j + 0.5) / N;
                    float f = (float)Layout.ForestFactor(x, z);
                    float n = (float)(Layout.ColourNoise(x / 6, z / 6) * 0.5 + 0.5), n2 = (float)(Layout.ColourNoiseA(x / 9, z / 9) * 0.5 + 0.5);
                    Color c = Color.Lerp(Color.Lerp(grass, grass2, n), Color.Lerp(floor, floor2, n2), f) * 1.18f;
                    float speck = 0.84f + (float)r.Next() * 0.16f - (r.Next() < 0.06 ? 0.1f : 0f);
                    px[j * N + i] = c * speck;
                }
            var tex = new Texture2D(N, N, TextureFormat.RGBA32, true) { filterMode = FilterMode.Point, wrapMode = TextureWrapMode.Clamp, anisoLevel = 8, name = "Ground colours" };
            tex.SetPixels32(px);
            tex.Apply(true);
            return tex;
        }

        // ---------------------------------------------------------------- models
        Model LoadModel(string name)
        {
            var prefab = Resources.Load<GameObject>("Models/" + name);
            if (!prefab) return null; // the .glb files import as prefabs once glTFast is installed
            var model = new Model();
            var root = prefab.transform;
            bool any = false;
            foreach (var mf in prefab.GetComponentsInChildren<MeshFilter>(true))
            {
                var mr = mf.GetComponent<MeshRenderer>();
                if (!mf.sharedMesh || !mr) continue;
                var local = root.worldToLocalMatrix * mf.transform.localToWorldMatrix;
                var mats = new Material[mr.sharedMaterials.Length];
                for (int i = 0; i < mats.Length; i++) { mats[i] = new Material(mr.sharedMaterials[i]) { enableInstancing = true }; }
                model.parts.Add((mf.sharedMesh, mats, local));
                var b = TransformBounds(mf.sharedMesh.bounds, local);
                if (!any) { model.bounds = b; any = true; } else model.bounds.Encapsulate(b);
            }
            return any ? model : null;
        }

        static Bounds TransformBounds(Bounds b, Matrix4x4 m)
        {
            var r = new Bounds(m.MultiplyPoint3x4(b.center), Vector3.zero);
            for (int i = 0; i < 8; i++)
            {
                var c = b.center + Vector3.Scale(b.extents, new Vector3((i & 1) == 0 ? -1 : 1, (i & 2) == 0 ? -1 : 1, (i & 4) == 0 ? -1 : 1));
                r.Encapsulate(m.MultiplyPoint3x4(c));
            }
            return r;
        }

        // place a model: base centre at pos, turned by rot (radians), scaled
        void AddModel(Model model, Vector3 pos, float rot, Vector3 scale, bool shadows)
        {
            var q = Quaternion.Euler(0, -rot * Mathf.Rad2Deg, 0);
            var baseCentre = new Vector3(model.bounds.center.x, model.bounds.min.y, model.bounds.center.z);
            var origin = pos - q * Vector3.Scale(baseCentre, scale);
            var m = Matrix4x4.TRS(origin, q, scale);
            int chunk = ChunkOf(pos);
            foreach (var (mesh, mats, local) in model.parts)
                for (int s = 0; s < mesh.subMeshCount && s < mats.Length; s++)
                {
                    var key = (mesh, s, mats[s], chunk);
                    if (!batches.TryGetValue(key, out var bt)) batches[key] = bt = new Batch { mesh = mesh, sub = s, mat = mats[s], shadows = shadows, bounds = new Bounds(pos, Vector3.zero) };
                    var full = m * local;
                    bt.list.Add(full);
                    bt.bounds.Encapsulate(TransformBounds(mesh.bounds, full));
                }
        }

        int ChunkOf(Vector3 p)
        {
            int n = Mathf.CeilToInt(WorldLayout.Size / ChunkSize);
            int i = Mathf.Clamp(Mathf.FloorToInt((p.x + Layout.Half) / ChunkSize), 0, n - 1);
            int j = Mathf.Clamp(Mathf.FloorToInt((p.z + Layout.Half) / ChunkSize), 0, n - 1);
            return j * n + i;
        }

        static void Finish(Batch bt)
        {
            // draw calls take at most 1023 copies each
            int n = (bt.list.Count + 1022) / 1023;
            bt.arrays = new Matrix4x4[n][];
            for (int k = 0; k < n; k++) bt.arrays[k] = bt.list.GetRange(k * 1023, Mathf.Min(1023, bt.list.Count - k * 1023)).ToArray();
        }

        void Update()
        {
            foreach (var bt in batches.Values)
            {
                if (bt.arrays == null) continue;
                var rp = new RenderParams(bt.mat) { worldBounds = bt.bounds, shadowCastingMode = bt.shadows ? ShadowCastingMode.On : ShadowCastingMode.Off, receiveShadows = true };
                foreach (var arr in bt.arrays) Graphics.RenderMeshInstanced(rp, bt.mesh, bt.sub, arr);
            }
        }

        // ---------------------------------------------------------------- fallbacks (no glTFast yet)
        static Model Simple(params (Mesh mesh, Color colour, Matrix4x4 local)[] parts)
        {
            var model = new Model();
            bool any = false;
            foreach (var (mesh, colour, local) in parts)
            {
                model.parts.Add((mesh, new[] { Look.Mat(colour) }, local));
                var b = TransformBounds(mesh.bounds, local);
                if (!any) { model.bounds = b; any = true; } else model.bounds.Encapsulate(b);
            }
            return model;
        }
        static Mesh Builtin(string n) => Resources.GetBuiltinResource<Mesh>(n);
        static Model FallbackPine()
        {
            var bark = Look.Hex("#5b3a22"); var needles = Look.Hex("#1f5a2c");
            return Simple(
                (Builtin("Cylinder.fbx"), bark, Matrix4x4.TRS(new Vector3(0, 0.15f, 0), Quaternion.identity, new Vector3(0.06f, 0.15f, 0.06f))),
                (Look.Cone(), needles, Matrix4x4.TRS(new Vector3(0, 0.2f, 0), Quaternion.identity, new Vector3(0.42f, 0.45f, 0.42f))),
                (Look.Cone(), needles, Matrix4x4.TRS(new Vector3(0, 0.45f, 0), Quaternion.identity, new Vector3(0.33f, 0.38f, 0.33f))),
                (Look.Cone(), needles, Matrix4x4.TRS(new Vector3(0, 0.68f, 0), Quaternion.identity, new Vector3(0.22f, 0.32f, 0.22f))));
        }
        static Model FallbackBroadleaf()
        {
            return Simple(
                (Builtin("Cylinder.fbx"), Look.Hex("#5b3a22"), Matrix4x4.TRS(new Vector3(0, 0.3f, 0), Quaternion.identity, new Vector3(0.1f, 0.3f, 0.1f))),
                (Builtin("Sphere.fbx"), Look.Hex("#3f7a2a"), Matrix4x4.TRS(new Vector3(0, 0.72f, 0), Quaternion.identity, new Vector3(0.85f, 0.56f, 0.85f))));
        }
        static Model FallbackBush() => Simple((Builtin("Sphere.fbx"), Look.Hex("#4c8a34"), Matrix4x4.TRS(new Vector3(0, 0.35f, 0), Quaternion.identity, new Vector3(1f, 0.7f, 1f))));

        // ---------------------------------------------------------------- colliders, grass, props
        // trunks block movement and arrows; canopies are triggers, so they stop arrows but not people
        static void AddTreeCollider(Transform parent, TreeSpot t)
        {
            var go = new GameObject("Tree");
            go.transform.SetParent(parent, false);
            go.transform.position = new Vector3(t.x, t.y, t.z);
            var cap = go.AddComponent<CapsuleCollider>();
            cap.radius = t.trunkR + 0.05f; cap.height = t.trunkH; cap.center = new Vector3(0, t.trunkH / 2, 0);
            void Canopy(float y, float r) { var s = go.AddComponent<SphereCollider>(); s.isTrigger = true; s.center = new Vector3(0, y - t.y, 0); s.radius = r; }
            if (t.pine) { Canopy(t.canopyY + t.canopyH * 0.3f, t.canopyW * 0.32f); Canopy(t.canopyY + t.canopyH * 0.6f, t.canopyW * 0.2f); }
            else Canopy(t.canopyY + t.canopyH * 0.05f, t.canopyW * 0.42f);
        }

        // field grass: crossed alpha-tested quads with a blocky blade texture, instanced
        void BuildGrass()
        {
            var tex = new Texture2D(16, 16, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point, wrapMode = TextureWrapMode.Clamp };
            var r = new Mulberry32(61);
            var clear = new Color(0, 0, 0, 0);
            for (int y = 0; y < 16; y++) for (int x = 0; x < 16; x++) tex.SetPixel(x, y, clear);
            for (int blade = 0; blade < 7; blade++)
            {
                int bx = 1 + (int)(r.Next() * 14), h = 7 + (int)(r.Next() * 9);
                for (int y = 0; y < h; y++)
                {
                    int x = Mathf.Clamp(bx + (y > h / 2 ? (blade % 2 == 0 ? 1 : -1) : 0), 0, 15);
                    float g = 0.55f + 0.45f * y / h;
                    tex.SetPixel(x, y, new Color(0.3f * g, 0.62f * g + 0.1f, 0.18f * g, 1));
                }
            }
            tex.Apply();
            var mat = Look.Mat(Color.white, 0.02f, tex);
            mat = new Material(mat) { enableInstancing = true };
            mat.SetFloat("_AlphaClip", 1); mat.SetFloat("_Cutoff", 0.5f); mat.EnableKeyword("_ALPHATEST_ON");
            mat.SetFloat("_Cull", 0); mat.renderQueue = (int)RenderQueue.AlphaTest; mat.doubleSidedGI = true;
            var quad = CrossQuad();
            var model = new Model(); model.parts.Add((quad, new[] { mat }, Matrix4x4.identity)); model.bounds = quad.bounds;
            var rand = new Mulberry32(99);
            for (int k = 0; k < 9000; k++)
            {
                float rad = Mathf.Sqrt((float)rand.Next()) * (WorldLayout.FieldRadius + 4), a = (float)rand.Next() * Mathf.PI * 2;
                float x = Mathf.Cos(a) * rad, z = Mathf.Sin(a) * rad;
                if (rad > WorldLayout.FieldRadius - 2 && rand.Next() < (rad - WorldLayout.FieldRadius + 2) / 6) continue;
                float s = 0.8f + (float)rand.Next() * 0.6f;
                AddModel(model, new Vector3(x, Layout.Height(x, z) - 0.02f, z), (float)rand.Next() * 6.28f, new Vector3(0.6f * s, 0.55f * s * (0.75f + (float)rand.Next() * 0.6f), 0.6f * s), false);
            }
        }

        static Mesh CrossQuad()
        {
            var v = new List<Vector3>(); var uv = new List<Vector2>(); var t = new List<int>(); var n = new List<Vector3>();
            for (int q = 0; q < 2; q++)
            {
                float a = q * Mathf.PI / 2; var d = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a)) * 0.5f;
                int b = v.Count;
                v.Add(-d); v.Add(d); v.Add(d + Vector3.up); v.Add(-d + Vector3.up);
                uv.Add(new Vector2(0, 0)); uv.Add(new Vector2(1, 0)); uv.Add(new Vector2(1, 1)); uv.Add(new Vector2(0, 1));
                for (int i = 0; i < 4; i++) n.Add(Vector3.up); // lit like the ground, from either side
                t.AddRange(new[] { b, b + 2, b + 1, b, b + 3, b + 2 });
            }
            var m = new Mesh { name = "Cross quad" };
            m.SetVertices(v); m.SetUVs(0, uv); m.SetNormals(n); m.SetTriangles(t, 0); m.RecalculateBounds();
            return m;
        }

        void BuildRocksAndLogs()
        {
            var r = new Mulberry32(WorldLayout.Seed + 5);
            var props = new GameObject("Field cover").transform;
            props.SetParent(transform, false);
            var rock = Look.Hex("#8a8a84");
            for (int i = 0; i < 6; i++)
            {
                float a = i / 6f * Mathf.PI * 2 + (float)r.Next() * 0.6f, rad = 13 + (float)r.Next() * 22, s = 0.9f + (float)r.Next() * 0.7f;
                float x = Mathf.Cos(a) * rad, z = Mathf.Sin(a) * rad;
                var g = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                g.name = "Rock"; g.transform.SetParent(props, false);
                g.transform.position = new Vector3(x, Layout.Height(x, z) + s * 0.3f, z);
                g.transform.localScale = new Vector3(s * 2.4f, s * 1.5f, s * 2.1f);
                g.transform.rotation = Quaternion.Euler((float)r.Next() * 20, (float)r.Next() * 360, 0);
                g.GetComponent<MeshRenderer>().sharedMaterial = Look.Mat(rock, 0.15f);
            }
            for (int i = 0; i < 2; i++)
            {
                float a = (float)r.Next() * Mathf.PI * 2 + i * Mathf.PI, rad = 16 + (float)r.Next() * 12, len = 6 + (float)r.Next() * 2.5f, w = 0.38f + (float)r.Next() * 0.1f;
                float x = Mathf.Cos(a) * rad, z = Mathf.Sin(a) * rad;
                var g = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                g.name = "Fallen log"; g.transform.SetParent(props, false);
                g.transform.position = new Vector3(x, Layout.Height(x, z) + w * 0.8f, z);
                g.transform.rotation = Quaternion.Euler(0, -(a + Mathf.PI / 2) * Mathf.Rad2Deg, 90);
                g.transform.localScale = new Vector3(w * 2, len / 2, w * 2);
                g.GetComponent<MeshRenderer>().sharedMaterial = Look.Mat(Look.Hex("#5b4330"));
            }
        }
    }
}
