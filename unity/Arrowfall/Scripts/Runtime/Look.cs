// Materials and small procedural meshes, made in code so the project needs no art assets of its own.
using System.Collections.Generic;
using UnityEngine;

namespace Arrowfall
{
    public static class Look
    {
        static Shader lit;
        static readonly Dictionary<Color, Material> cache = new Dictionary<Color, Material>();

        // URP Lit when the project uses URP, otherwise the built-in Standard shader.
        public static Shader Lit
        {
            get
            {
                if (lit) return lit;
                lit = Shader.Find("Universal Render Pipeline/Lit");
                if (!lit) lit = Shader.Find("Standard");
                return lit;
            }
        }

        public static Material Mat(Color c, float smooth = 0.08f, Texture tex = null)
        {
            if (!tex && cache.TryGetValue(c, out var m)) return m;
            m = new Material(Lit) { name = "Arrowfall " + ColorUtility.ToHtmlStringRGB(c), enableInstancing = true };
            m.SetColor("_BaseColor", c); m.SetColor("_Color", c);
            m.SetFloat("_Smoothness", smooth); m.SetFloat("_Glossiness", smooth);
            if (tex) { m.SetTexture("_BaseMap", tex); m.SetTexture("_MainTex", tex); }
            if (!tex) cache[c] = m;
            return m;
        }

        // An unlit-looking glowing material (bright emission is what the bloom picks up).
        public static Material Glow(Color c, float intensity)
        {
            var m = new Material(Lit) { name = "Arrowfall glow" };
            m.SetColor("_BaseColor", c); m.SetColor("_Color", c);
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", c * intensity);
            m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            return m;
        }

        public static Color Hex(string hex) { ColorUtility.TryParseHtmlString(hex, out var c); return c; }

        public static GameObject Box(string name, Transform parent, Vector3 pos, Vector3 size, Color c, bool collider = false)
        {
            var g = GameObject.CreatePrimitive(PrimitiveType.Cube);
            g.name = name;
            if (!collider) Object.Destroy(g.GetComponent<Collider>());
            g.transform.SetParent(parent, false);
            g.transform.localPosition = pos;
            g.transform.localScale = size;
            g.GetComponent<MeshRenderer>().sharedMaterial = Mat(c);
            return g;
        }

        // A cone with its base on y = 0 (for the fallback pine when the tree models aren't imported).
        public static Mesh Cone(int sides = 9)
        {
            var v = new List<Vector3>(); var t = new List<int>();
            for (int i = 0; i < sides; i++)
            {
                float a0 = i * Mathf.PI * 2 / sides, a1 = (i + 1) * Mathf.PI * 2 / sides;
                int b = v.Count;
                v.Add(new Vector3(Mathf.Cos(a0) * 0.5f, 0, Mathf.Sin(a0) * 0.5f));
                v.Add(new Vector3(0, 1, 0));
                v.Add(new Vector3(Mathf.Cos(a1) * 0.5f, 0, Mathf.Sin(a1) * 0.5f));
                t.Add(b); t.Add(b + 1); t.Add(b + 2);
                v.Add(new Vector3(Mathf.Cos(a0) * 0.5f, 0, Mathf.Sin(a0) * 0.5f));
                v.Add(new Vector3(Mathf.Cos(a1) * 0.5f, 0, Mathf.Sin(a1) * 0.5f));
                v.Add(Vector3.zero);
                t.Add(b + 3); t.Add(b + 4); t.Add(b + 5);
            }
            var m = new Mesh { name = "Cone" };
            m.SetVertices(v); m.SetTriangles(t, 0); m.RecalculateNormals(); m.RecalculateBounds();
            return m;
        }

        // A 16 × 16 speckled tile shown with point filtering: the web game's blocky pixel look.
        public static Texture2D Speckle(int seed, float lo, float hi)
        {
            var tex = new Texture2D(16, 16, TextureFormat.RGBA32, true) { filterMode = FilterMode.Point, wrapMode = TextureWrapMode.Repeat, anisoLevel = 8 };
            var r = new Mulberry32((uint)seed);
            for (int y = 0; y < 16; y++) for (int x = 0; x < 16; x++)
                {
                    float v = Mathf.Lerp(lo, hi, (float)r.Next()) - (r.Next() < 0.06 ? 0.12f : 0f);
                    tex.SetPixel(x, y, new Color(v, v, v, 1));
                }
            tex.Apply(true);
            return tex;
        }
    }
}
