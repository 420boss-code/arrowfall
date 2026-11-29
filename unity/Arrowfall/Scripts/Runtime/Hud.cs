// A light on-screen display drawn with IMGUI (no UI assets needed): crosshair, draw meter, arrows,
// stamina, hits and takedowns, floating damage numbers and a "click to play" hint.
using System.Collections.Generic;
using UnityEngine;

namespace Arrowfall
{
    public class Hud : MonoBehaviour
    {
        public PlayerController player;
        public Bow bow;

        struct Number { public Vector3 pos; public int value; public bool crit; public float age; }
        static readonly List<Number> numbers = new List<Number>();
        Texture2D white;
        GUIStyle big, small, centre, num;

        public static void DamageNumber(Vector3 pos, int value, bool crit) => numbers.Add(new Number { pos = pos, value = value, crit = crit });

        void Update()
        {
            for (int i = numbers.Count - 1; i >= 0; i--)
            {
                var n = numbers[i]; n.age += Time.deltaTime; n.pos += Vector3.up * Time.deltaTime * 0.8f; numbers[i] = n;
                if (n.age > 1.1f) numbers.RemoveAt(i);
            }
        }

        void Styles()
        {
            if (white) return;
            white = Texture2D.whiteTexture;
            big = new GUIStyle(GUI.skin.label) { fontStyle = FontStyle.Bold, alignment = TextAnchor.LowerRight };
            small = new GUIStyle(GUI.skin.label) { fontStyle = FontStyle.Bold };
            centre = new GUIStyle(GUI.skin.label) { fontStyle = FontStyle.Bold, alignment = TextAnchor.MiddleCenter };
            num = new GUIStyle(centre);
        }

        void Box(Rect r, Color c) { var old = GUI.color; GUI.color = c; GUI.DrawTexture(r, white); GUI.color = old; }
        static void Shadowed(Rect r, string text, GUIStyle s, Color c)
        {
            var old = GUI.color;
            GUI.color = new Color(0, 0, 0, 0.6f * c.a); GUI.Label(new Rect(r.x + 1, r.y + 2, r.width, r.height), text, s);
            GUI.color = c; GUI.Label(r, text, s);
            GUI.color = old;
        }

        void OnGUI()
        {
            if (!player || !bow) return;
            Styles();
            float u = Screen.height / 1080f; // scale with the window
            big.fontSize = Mathf.RoundToInt(44 * u); small.fontSize = Mathf.RoundToInt(18 * u); centre.fontSize = Mathf.RoundToInt(22 * u); num.fontSize = Mathf.RoundToInt(26 * u);
            float cx = Screen.width / 2f, cy = Screen.height / 2f;

            // crosshair
            Color ch = new Color(1, 1, 1, 0.9f);
            Box(new Rect(cx - 1, cy - 12 * u, 2, 8 * u), ch); Box(new Rect(cx - 1, cy + 4 * u, 2, 8 * u), ch);
            Box(new Rect(cx - 12 * u, cy - 1, 8 * u, 2), ch); Box(new Rect(cx + 4 * u, cy - 1, 8 * u, 2), ch);

            // draw meter: white to gold, glowing blue at full draw (a critical shot)
            if (bow.Drawing)
            {
                float w = 130 * u, h = 7 * u, f = bow.DrawFrac;
                var r = new Rect(cx - w / 2, cy + 46 * u, w, h);
                Box(r, new Color(0, 0, 0, 0.45f));
                Box(new Rect(r.x, r.y, w * f, h), f >= 1 ? new Color(0.8f, 0.92f, 1f) : Color.Lerp(new Color(0.8f, 0.8f, 0.8f), new Color(0.95f, 0.8f, 0.45f), f));
                Shadowed(new Rect(cx - 100 * u, r.yMax + 2 * u, 200 * u, 24 * u), f >= 1 ? "Full draw – critical!" : $"{Mathf.RoundToInt(bow.Power * 100)}% power", centre, new Color(0.95f, 0.92f, 0.85f, 0.9f));
            }

            // arrows, bottom right
            Shadowed(new Rect(Screen.width - 260 * u, Screen.height - 80 * u, 236 * u, 60 * u), $"{bow.arrows} arrows", big, bow.arrows == 0 ? new Color(1, 0.42f, 0.31f) : Color.white);

            // stamina and stats, bottom left
            float sw = 300 * u;
            var sr = new Rect(24 * u, Screen.height - 44 * u, sw, 12 * u);
            Box(sr, new Color(0, 0, 0, 0.5f));
            Box(new Rect(sr.x, sr.y, sw * player.Stamina / player.staminaMax, sr.height), new Color(0.35f, 0.82f, 0.5f));
            Shadowed(new Rect(24 * u, Screen.height - 76 * u, 600 * u, 28 * u), $"Hits {bow.Hits}   Takedowns {bow.Takedowns}   Arrows loosed {bow.Shots}{(player.Crouching ? "   · crouched" : player.Sprinting ? "   · sprinting" : "")}", small, new Color(1, 1, 1, 0.9f));

            // floating damage numbers
            var cam = player.Cam;
            foreach (var n in numbers)
            {
                var p = cam.WorldToScreenPoint(n.pos);
                if (p.z <= 0) continue;
                float a = Mathf.Clamp01(1.1f - n.age);
                Shadowed(new Rect(p.x - 60 * u, Screen.height - p.y - 18 * u, 120 * u, 36 * u), n.value.ToString(), num, n.crit ? new Color(0.75f, 0.9f, 1f, a) : new Color(1f, 0.93f, 0.66f, a));
            }

            if (!player.MouseCaptured)
            {
                var r = new Rect(cx - 340 * u, cy - 120 * u, 680 * u, 64 * u);
                Box(r, new Color(0.06f, 0.08f, 0.12f, 0.72f));
                Shadowed(r, "Click to play  ·  WASD move · Shift sprint · C crouch · Space jump\nHold left mouse to draw, let go to loose · right mouse zoom · E pick up arrows · Esc free the mouse", centre, Color.white);
            }
        }
    }
}
