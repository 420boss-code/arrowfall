// First-person archer: walk, sprint, crouch and jump with a CharacterController; the same speeds,
// stamina and jump as the web game (src/config.js, archer). Click to capture the mouse; Esc frees it.
using UnityEngine;

namespace Arrowfall
{
    [RequireComponent(typeof(CharacterController))]
    public class PlayerController : MonoBehaviour
    {
        public float walkSpeed = 3.4f, runSpeed = 6.2f, crouchSpeed = 1.7f, jumpVelocity = 5.2f, gravity = 18f;
        public float height = 1.8f, crouchHeight = 1.25f, eyeBelowTop = 0.18f;
        public float staminaMax = 100f, staminaDrain = 22f, staminaRegen = 16f, staminaJumpCost = 12f;
        public float sensitivity = 2.2f;

        public Camera Cam { get; private set; }
        public float Stamina { get; private set; }
        public bool Crouching { get; private set; }
        public bool Sprinting { get; private set; }
        public float MoveSlow = 1f; // the bow slows you while drawing

        CharacterController cc;
        float yaw, pitch, vy, eyeY;
        bool crouchToggle;

        public void Init(Camera cam, float startYawDeg)
        {
            cc = GetComponent<CharacterController>();
            cc.height = height; cc.radius = 0.38f; cc.center = new Vector3(0, height / 2, 0);
            cc.stepOffset = 0.45f; cc.slopeLimit = 50f;
            Cam = cam;
            cam.transform.SetParent(transform, false);
            eyeY = height - eyeBelowTop;
            cam.transform.localPosition = new Vector3(0, eyeY, 0);
            yaw = startYawDeg;
            Stamina = staminaMax;
        }

        public bool MouseCaptured => Cursor.lockState == CursorLockMode.Locked;

        void Update()
        {
            if (!cc) return;
            float dt = Time.deltaTime;
            // mouse capture
            if (Controls.Pressed(Key.Escape)) { Cursor.lockState = CursorLockMode.None; Cursor.visible = true; }
            else if (Controls.LeftPressed && !MouseCaptured) { Cursor.lockState = CursorLockMode.Locked; Cursor.visible = false; }

            if (MouseCaptured)
            {
                var d = Controls.MouseDelta * sensitivity;
                yaw += d.x; pitch = Mathf.Clamp(pitch - d.y, -85f, 85f);
            }
            transform.rotation = Quaternion.Euler(0, yaw, 0);
            Cam.transform.localRotation = Quaternion.Euler(pitch, 0, 0);

            // movement
            float fwd = (Controls.Held(Key.W) ? 1 : 0) - (Controls.Held(Key.S) ? 1 : 0);
            float str = (Controls.Held(Key.D) ? 1 : 0) - (Controls.Held(Key.A) ? 1 : 0);
            if (Controls.Pressed(Key.C)) crouchToggle = !crouchToggle;
            bool wantSprint = Controls.Held(Key.Shift) && fwd > 0;
            if (wantSprint || Controls.Pressed(Key.Space)) crouchToggle = false;
            Crouching = crouchToggle || Controls.Held(Key.Ctrl);
            Sprinting = wantSprint && !Crouching && MoveSlow >= 1f && Stamina > (Sprinting ? 0 : 8);
            Stamina = Mathf.Clamp(Stamina + (Sprinting ? -staminaDrain : staminaRegen) * dt, 0, staminaMax);

            float speed = (Crouching ? crouchSpeed : Sprinting ? runSpeed : walkSpeed) * MoveSlow;
            var move = (transform.forward * fwd + transform.right * str);
            if (move.sqrMagnitude > 1) move.Normalize();

            if (cc.isGrounded)
            {
                vy = -2f;
                if (Controls.Pressed(Key.Space) && Stamina >= staminaJumpCost) { vy = jumpVelocity; Stamina -= staminaJumpCost; }
            }
            vy -= gravity * dt;
            cc.Move((move * speed + Vector3.up * vy) * dt);

            // crouch height, eased
            float h = Crouching ? crouchHeight : height;
            cc.height = Mathf.MoveTowards(cc.height, h, dt * 4f);
            cc.center = new Vector3(0, cc.height / 2, 0);
            eyeY = Mathf.Lerp(eyeY, h - eyeBelowTop, 1 - Mathf.Exp(-dt * 14f));
            Cam.transform.localPosition = new Vector3(0, eyeY, 0);
        }
    }
}
