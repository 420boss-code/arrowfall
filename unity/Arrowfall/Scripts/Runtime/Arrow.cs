// An arrow in flight: 20 m/s² gravity and ×0.99 drag every Minecraft tick (1/20 s), swept with a ray
// each frame so it never skips through a target. It sticks where it lands: in the ground, a trunk,
// a canopy or a training dummy (and is carried with it).
using System.Collections.Generic;
using UnityEngine;

namespace Arrowfall
{
    public class Arrow : MonoBehaviour
    {
        public const float Gravity = 20f, DragPerTick = 0.99f, TicksPerSecond = 20f, Length = 0.78f;
        public const int BaseDamage = 2, HpScale = 5;
        public static readonly List<Arrow> All = new List<Arrow>();

        Vector3 velocity;
        bool stuck, crit;
        float life;
        Collider ignore;
        Bow owner;
        public bool Collectable => stuck && !transform.parent;

        void OnEnable() => All.Add(this);
        void OnDisable() => All.Remove(this);

        public void Launch(Bow from, Vector3 pos, Vector3 vel, bool critical, Collider shooter)
        {
            owner = from; transform.position = pos; velocity = vel; crit = critical; ignore = shooter;
            transform.rotation = Quaternion.LookRotation(vel);
        }

        void Update()
        {
            float dt = Time.deltaTime;
            life += dt;
            if (stuck) { if (life > 60f) Destroy(gameObject); return; }
            if (life > 8f || transform.position.y < -50f) { Destroy(gameObject); return; }
            var from = transform.position;
            velocity.y -= Gravity * dt;
            velocity *= Mathf.Pow(DragPerTick, dt * TicksPerSecond);
            var step = velocity * dt;
            var hits = Physics.RaycastAll(from, step.normalized, step.magnitude + Length, ~0, QueryTriggerInteraction.Collide);
            System.Array.Sort(hits, (a, b) => a.distance.CompareTo(b.distance));
            foreach (var h in hits)
            {
                if (h.collider == ignore || h.collider.GetComponentInParent<Arrow>()) continue;
                Stick(h);
                return;
            }
            transform.position = from + step;
            transform.rotation = Quaternion.LookRotation(velocity);
        }

        void Stick(RaycastHit h)
        {
            stuck = true; life = 0;
            // the ray starts at the nock: leave the tip buried 15 cm deep
            transform.position = h.point - velocity.normalized * (Length - 0.15f);
            var dummy = h.collider.GetComponentInParent<TargetDummy>();
            if (dummy && dummy.Alive)
            {
                // damage from impact speed in blocks per tick, as in Minecraft, scaled to 100 HP
                float speed = velocity.magnitude / TicksPerSecond;
                int dmg = Mathf.CeilToInt(BaseDamage * speed);
                if (crit) dmg += Random.Range(0, dmg / 2 + 2);
                bool killed = dummy.Hit(dmg * HpScale, crit, velocity);
                if (owner) { owner.Hits++; if (killed) owner.Takedowns++; }
                transform.SetParent(dummy.transform, true);
            }
            else if (h.collider.isTrigger) { /* caught in a canopy: hangs there */ }
        }

        // shaft, steel tip and red-and-white fletching
        public static GameObject BuildVisual(Transform parent)
        {
            var root = new GameObject("Arrow");
            if (parent) root.transform.SetParent(parent, false);
            Look.Box("Shaft", root.transform, new Vector3(0, 0, Length * 0.5f), new Vector3(0.018f, 0.018f, Length), Look.Hex("#c9a06a"));
            Look.Box("Tip", root.transform, new Vector3(0, 0, Length + 0.03f), new Vector3(0.03f, 0.03f, 0.07f), Look.Hex("#9aa3ad"));
            Look.Box("Feather", root.transform, new Vector3(0, 0.02f, 0.08f), new Vector3(0.004f, 0.04f, 0.12f), Look.Hex("#e04a3a"));
            Look.Box("Feather", root.transform, new Vector3(0.02f, 0, 0.08f), new Vector3(0.04f, 0.004f, 0.12f), Look.Hex("#f2efe6"));
            foreach (var r in root.GetComponentsInChildren<Renderer>()) r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            return root;
        }
    }
}
