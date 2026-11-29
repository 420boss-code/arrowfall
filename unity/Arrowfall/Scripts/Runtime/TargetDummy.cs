// A blocky training dummy in a red tunic on a post: 100 HP, flashes when hit, topples when it runs
// out and stands up again a few seconds later.
using UnityEngine;

namespace Arrowfall
{
    public class TargetDummy : MonoBehaviour
    {
        public float maxHp = 100f, respawnAfter = 6f;
        public float Hp { get; private set; }
        public bool Alive => Hp > 0;

        Renderer[] renderers;
        Color[] baseColours;
        float flash, downFor, fall;
        Vector3 fallAxis = Vector3.right;
        Quaternion upright;

        public static TargetDummy Create(Transform parent, Vector3 pos, float yawDeg)
        {
            var go = new GameObject("Training dummy");
            go.transform.SetParent(parent, false);
            go.transform.position = pos;
            go.transform.rotation = Quaternion.Euler(0, yawDeg, 0);
            var t = go.transform;
            Color straw = Look.Hex("#d9c27a"), tunic = Look.Hex("#c8352b"), dark = Look.Hex("#6e1c16"), wood = Look.Hex("#5b3a22"), skin = Look.Hex("#e3d4a0");
            Look.Box("Post", t, new Vector3(0, 0.45f, 0), new Vector3(0.12f, 0.9f, 0.12f), wood);
            Look.Box("Legs", t, new Vector3(0, 0.72f, 0), new Vector3(0.36f, 0.3f, 0.2f), dark);
            Look.Box("Body", t, new Vector3(0, 1.17f, 0), new Vector3(0.5f, 0.62f, 0.26f), tunic);
            Look.Box("Arms", t, new Vector3(0, 1.36f, 0), new Vector3(1.1f, 0.14f, 0.14f), straw);
            Look.Box("Head", t, new Vector3(0, 1.66f, 0), new Vector3(0.34f, 0.34f, 0.34f), skin);
            Look.Box("Hood", t, new Vector3(0, 1.84f, -0.02f), new Vector3(0.38f, 0.1f, 0.38f), tunic);
            Look.Box("Target", t, new Vector3(0, 1.2f, 0.135f), new Vector3(0.22f, 0.22f, 0.01f), Look.Hex("#f2efe6"));
            Look.Box("Bull", t, new Vector3(0, 1.2f, 0.142f), new Vector3(0.09f, 0.09f, 0.01f), tunic);
            var col = go.AddComponent<CapsuleCollider>();
            col.center = new Vector3(0, 1.15f, 0); col.height = 1.5f; col.radius = 0.3f;
            var d = go.AddComponent<TargetDummy>();
            d.Hp = d.maxHp;
            d.upright = go.transform.rotation;
            return d;
        }

        void Awake() { Hp = maxHp; }

        void Start()
        {
            renderers = GetComponentsInChildren<Renderer>();
            baseColours = new Color[renderers.Length];
            for (int i = 0; i < renderers.Length; i++)
            {
                // own copies, so one dummy can flash without the others
                renderers[i].material = new Material(renderers[i].sharedMaterial);
                baseColours[i] = renderers[i].material.GetColor("_BaseColor");
            }
        }

        // returns true when this hit takes the dummy down
        public bool Hit(float damage, bool crit, Vector3 from)
        {
            if (!Alive) return false;
            Hp = Mathf.Max(0, Hp - damage);
            flash = 0.18f;
            Hud.DamageNumber(transform.position + Vector3.up * 2.1f, Mathf.RoundToInt(damage), crit);
            if (Hp > 0) return false;
            downFor = 0; fall = 0;
            var flat = new Vector3(from.x, 0, from.z);
            fallAxis = flat.sqrMagnitude > 0.001f ? Vector3.Cross(Vector3.up, flat.normalized) : Vector3.right;
            return true;
        }

        void Update()
        {
            float dt = Time.deltaTime;
            if (flash > 0) flash -= dt;
            for (int i = 0; i < renderers.Length; i++)
                renderers[i].material.SetColor("_BaseColor", flash > 0 ? Color.Lerp(baseColours[i], Color.white, 0.7f) : baseColours[i]);
            if (Alive) { transform.rotation = Quaternion.Slerp(transform.rotation, upright, 1 - Mathf.Exp(-dt * 8)); return; }
            // topple over, then stand up again with fresh straw
            fall = Mathf.Min(1, fall + dt * 2.2f);
            transform.rotation = Quaternion.AngleAxis(fall * fall * 88f, fallAxis) * upright;
            downFor += dt;
            if (downFor > respawnAfter)
            {
                Hp = maxHp;
                foreach (var a in GetComponentsInChildren<Arrow>()) Destroy(a.gameObject);
            }
        }
    }
}
