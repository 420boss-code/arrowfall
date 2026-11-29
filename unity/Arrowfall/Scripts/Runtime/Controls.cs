// Keyboard and mouse, whichever input system the project uses: the Input System package (the
// Unity 6 default) or the old Input Manager. Mouse movement comes back in roughly the same units
// from both.
using UnityEngine;

namespace Arrowfall
{
    public enum Key { W, A, S, D, Shift, Space, C, Ctrl, E, F, Q, V, Escape }

    public static class Controls
    {
#if ENABLE_INPUT_SYSTEM
        static UnityEngine.InputSystem.Controls.KeyControl K(Key k)
        {
            var kb = UnityEngine.InputSystem.Keyboard.current;
            if (kb == null) return null;
            switch (k)
            {
                case Key.W: return kb.wKey; case Key.A: return kb.aKey; case Key.S: return kb.sKey; case Key.D: return kb.dKey;
                case Key.Shift: return kb.leftShiftKey; case Key.Space: return kb.spaceKey; case Key.C: return kb.cKey;
                case Key.Ctrl: return kb.leftCtrlKey; case Key.E: return kb.eKey; case Key.F: return kb.fKey; case Key.Q: return kb.qKey;
                case Key.V: return kb.vKey; default: return kb.escapeKey;
            }
        }
        public static bool Held(Key k) { var c = K(k); return c != null && c.isPressed; }
        public static bool Pressed(Key k) { var c = K(k); return c != null && c.wasPressedThisFrame; }
        static UnityEngine.InputSystem.Mouse M => UnityEngine.InputSystem.Mouse.current;
        public static Vector2 MouseDelta => M != null ? M.delta.ReadValue() * 0.05f : Vector2.zero;
        public static bool LeftHeld => M != null && M.leftButton.isPressed;
        public static bool LeftPressed => M != null && M.leftButton.wasPressedThisFrame;
        public static bool RightHeld => M != null && M.rightButton.isPressed;
#else
        static KeyCode K(Key k)
        {
            switch (k)
            {
                case Key.W: return KeyCode.W; case Key.A: return KeyCode.A; case Key.S: return KeyCode.S; case Key.D: return KeyCode.D;
                case Key.Shift: return KeyCode.LeftShift; case Key.Space: return KeyCode.Space; case Key.C: return KeyCode.C;
                case Key.Ctrl: return KeyCode.LeftControl; case Key.E: return KeyCode.E; case Key.F: return KeyCode.F; case Key.Q: return KeyCode.Q;
                case Key.V: return KeyCode.V; default: return KeyCode.Escape;
            }
        }
        public static bool Held(Key k) => Input.GetKey(K(k));
        public static bool Pressed(Key k) => Input.GetKeyDown(K(k));
        public static Vector2 MouseDelta => new Vector2(Input.GetAxisRaw("Mouse X"), Input.GetAxisRaw("Mouse Y"));
        public static bool LeftHeld => Input.GetMouseButton(0);
        public static bool LeftPressed => Input.GetMouseButtonDown(0);
        public static bool RightHeld => Input.GetMouseButton(1);
#endif
    }
}
