// The Minecraft-style bow from the web game (src/config.js, bow):
//   charge  f = held / 1 s (capped at 1); power = (f² + 2f) / 3; below 0.1 power nothing is fired
//   launch  power × 60 m/s plus your own movement, with a little random scatter
//   damage  ceil(2 × impact speed in blocks a tick), + a random bonus at full draw (critical), × 5
// Hold the left mouse button to draw, let go to loose, right button to zoom. E picks arrows up.
using System.Collections.Generic;
using UnityEngine;

namespace Arrowfall
{
    public class Bow : MonoBehaviour
    {
        public float fullDrawTime = 1f, minPower = 0.1f, fullSpeed = 60f, inaccuracy = 0.0075f;
        public float drawMoveFactor = 0.2f, drawZoom = 0.15f, zoomFov = 52f, baseFov = 70f;
        public int arrows = 30, maxArrows = 45;
        public float pickupRadius = 2.6f;

        public bool Drawing { get; private set; }
        public float DrawFrac => Mathf.Min(1f, drawTime / fullDrawTime);
        public float Power { get { float f = DrawFrac; return (f * f + 2 * f) / 3f; } }
        public int Hits, Takedowns, Shots;

        PlayerController player;
        CharacterController cc;
        float drawTime, cooldown;
        Transform bowRoot, nocked;
        LineRenderer str;
        static readonly System.Random rng = new System.Random();

        public void Init(PlayerController p)
        {
            player = p;
            cc = p.GetComponent<CharacterController>();
            BuildViewModel();
        }

        // ---------------------------------------------------------------- first-person bow (voxel style)
        void BuildViewModel()
        {
            bowRoot = new GameObject("Bow (view)").transform;
            bowRoot.SetParent(player.Cam.transform, false);
            bowRoot.localPosition = new Vector3(-0.2f, -0.2f, 0.5f);
            bowRoot.localRotation = Quaternion.Euler(0, -8, 12);
            bowRoot.localScale = Vector3.one * 0.6f;
            Color wood = Look.Hex("#6b4423"), dark = Look.Hex("#3e2614"), tip = Look.Hex("#a77b4a");
            for (int i = -9; i <= 9; i++)
            {
                float y = i / 18f; // -0.5 … 0.5
                float z = 0.12f * (1 - (2 * y) * (2 * y));
                var c = Mathf.Abs(i) <= 1 ? dark : Mathf.Abs(i) >= 8 ? tip : wood;
                Look.Box("Limb", bowRoot, new Vector3(0, y, z), new Vector3(0.045f, 0.06f, 0.045f), c).GetComponent<Renderer>().shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            }
            var sgo = new GameObject("String");
            sgo.transform.SetParent(bowRoot, false);
            str = sgo.AddComponent<LineRenderer>();
            str.useWorldSpace = false; str.positionCount = 3; str.widthMultiplier = 0.006f;
            str.material = Look.Mat(Look.Hex("#e8e2cf"));
            str.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            nocked = Arrow.BuildVisual(bowRoot).transform;
            nocked.name = "Nocked arrow";
        }

        void LateUpdate()
        {
            float pull = 0.03f + DrawFrac * 0.3f;
            str.SetPosition(0, new Vector3(0, 0.5f, 0));
            str.SetPosition(1, new Vector3(0, 0, -pull));
            str.SetPosition(2, new Vector3(0, -0.5f, 0));
            nocked.gameObject.SetActive(arrows > 0 && cooldown <= 0);
            nocked.localPosition = new Vector3(0, 0, -pull);
            nocked.localRotation = Quaternion.identity;
            // a small shake once fully drawn, and the bow tilts up while drawing
            float shake = DrawFrac >= 1 ? Mathf.Sin(Time.time * 30) * 0.003f : 0;
            bowRoot.localPosition = new Vector3(-0.2f + shake, -0.2f + DrawFrac * 0.05f, 0.5f - DrawFrac * 0.04f);
        }

        void Update()
        {
            if (!player) return;
            float dt = Time.deltaTime;
            cooldown -= dt;
            bool captured = player.MouseCaptured;
            if (captured && Controls.LeftHeld && !Drawing && arrows > 0 && cooldown <= 0) { Drawing = true; drawTime = 0; }
            if (Drawing)
            {
                drawTime += dt;
                if (!Controls.LeftHeld || !captured) Release();
            }
            player.MoveSlow = Drawing ? drawMoveFactor : 1f;
            // field of view: narrows as you draw (f² curve); right button zooms further
            float f = DrawFrac, target = baseFov * (1 - drawZoom * f * f);
            if (Drawing && Controls.RightHeld) target = zoomFov;
            player.Cam.fieldOfView = Mathf.Lerp(player.Cam.fieldOfView, target, 1 - Mathf.Exp(-dt * 12f));
            if (Controls.Pressed(Key.E)) Pickup();
        }

        void Release()
        {
            Drawing = false;
            float power = Power;
            if (power < minPower) return; // too weak: the arrow stays on the string
            var cam = player.Cam.transform;
            var dir = cam.forward;
            dir += new Vector3(Gauss(), Gauss(), Gauss()) * inaccuracy;
            dir.Normalize();
            var vel = dir * (power * fullSpeed) + cc.velocity;
            var go = Arrow.BuildVisual(null);
            var arrow = go.AddComponent<Arrow>();
            arrow.Launch(this, cam.position + cam.forward * 0.4f, vel, DrawFrac >= 1f, cc);
            arrows--; Shots++;
            cooldown = 0.35f; // reach back to the quiver and nock the next arrow
            drawTime = 0;
        }

        static float Gauss()
        {
            double u = 1 - rng.NextDouble(), v = rng.NextDouble();
            return (float)(System.Math.Sqrt(-2 * System.Math.Log(u)) * System.Math.Cos(2 * System.Math.PI * v));
        }

        void Pickup()
        {
            var near = new List<Arrow>();
            foreach (var a in Arrow.All) if (a.Collectable && (a.transform.position - transform.position).sqrMagnitude < pickupRadius * pickupRadius) near.Add(a);
            foreach (var a in near)
            {
                if (arrows >= maxArrows) break;
                arrows++;
                Destroy(a.gameObject);
            }
        }
    }
}
