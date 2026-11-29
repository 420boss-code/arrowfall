// Put this on one empty GameObject in a scene (Arrowfall ▸ Create Forest Scene does it for you) and
// press Play: it builds the sky, light and post-processing, the Greenwood map from the web game's
// seed, training dummies in the field and a first-person archer at Blue's spawn.
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Arrowfall
{
    public class ArrowfallGame : MonoBehaviour
    {
        [Header("Look")]
        public Color sunColour = new Color(1f, 0.945f, 0.84f);
        public float sunIntensity = 1.7f;
        public Color fogColour = new Color(0.66f, 0.75f, 0.68f);
        [Range(0, 0.05f)] public float fogDensity = 0.011f;
        [Header("Play")]
        public int trainingDummies = 10;

        void Awake()
        {
            BuildAtmosphere();
            var layout = new WorldLayout();
            var world = new GameObject("World").AddComponent<WorldBuilder>();
            world.Build(layout);

            var dummies = new GameObject("Training dummies").transform;
            for (int i = 0; i < trainingDummies; i++)
            {
                float a = i / (float)trainingDummies * Mathf.PI * 2 + 0.3f, r = 16 + (i % 3) * 7;
                float x = Mathf.Cos(a) * r, z = Mathf.Sin(a) * r;
                float yaw = Mathf.Atan2(x - 118, z) * Mathf.Rad2Deg + 180; // face Blue's spawn, roughly
                TargetDummy.Create(dummies, new Vector3(x, layout.Height(x, z), z), yaw);
            }

            SpawnPlayer(layout);
        }

        void SpawnPlayer(WorldLayout layout)
        {
            var spawn = layout.BlueSpawns[0];
            spawn.y = layout.Height(spawn.x, spawn.z) + 0.05f;
            var go = new GameObject("Archer");
            go.transform.position = spawn;
            go.AddComponent<CharacterController>();
            var pc = go.AddComponent<PlayerController>();

            var cam = Camera.main;
            if (!cam) cam = new GameObject("Main Camera") { tag = "MainCamera" }.AddComponent<Camera>();
            if (!cam.GetComponent<AudioListener>()) cam.gameObject.AddComponent<AudioListener>();
            cam.nearClipPlane = 0.05f; cam.farClipPlane = 450f; cam.fieldOfView = 70f;
            cam.clearFlags = CameraClearFlags.Skybox;
            var data = cam.GetUniversalAdditionalCameraData();
            data.renderPostProcessing = true;
            data.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;
            data.antialiasingQuality = AntialiasingQuality.High;
            data.renderShadows = true;

            pc.Init(cam, -90f); // face west, towards the field
            var bow = go.AddComponent<Bow>();
            bow.Init(pc);
            var hud = gameObject.AddComponent<Hud>();
            hud.player = pc; hud.bow = bow;
        }

        void BuildAtmosphere()
        {
            // one sun: low enough for long, soft shadows across the field
            foreach (var l in FindObjectsByType<Light>(FindObjectsSortMode.None)) if (l.type == LightType.Directional) Destroy(l.gameObject);
            var sun = new GameObject("Sun").AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.color = sunColour; sun.intensity = sunIntensity;
            sun.shadows = LightShadows.Soft; sun.shadowStrength = 0.85f; sun.shadowBias = 0.03f; sun.shadowNormalBias = 0.3f;
            var sunDir = new Vector3(-0.45f, 0.8f, 0.35f).normalized; // the web game's sun
            sun.transform.rotation = Quaternion.LookRotation(-sunDir);
            RenderSettings.sun = sun;

            var sky = Shader.Find("Skybox/Procedural");
            if (sky)
            {
                var m = new Material(sky);
                m.SetFloat("_SunDisk", 2); m.SetFloat("_SunSize", 0.035f); m.SetFloat("_SunSizeConvergence", 6f);
                m.SetFloat("_AtmosphereThickness", 0.85f); m.SetFloat("_Exposure", 1.25f);
                m.SetColor("_SkyTint", new Color(0.45f, 0.62f, 0.9f)); m.SetColor("_GroundColor", new Color(0.36f, 0.4f, 0.33f));
                RenderSettings.skybox = m;
            }
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.62f, 0.72f, 0.86f);
            RenderSettings.ambientEquatorColor = new Color(0.47f, 0.55f, 0.47f);
            RenderSettings.ambientGroundColor = new Color(0.26f, 0.24f, 0.18f);
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Exponential;
            RenderSettings.fogColor = fogColour;
            RenderSettings.fogDensity = fogDensity;

            // shadows reach further than URP's default
            if (GraphicsSettings.currentRenderPipeline is UniversalRenderPipelineAsset urp) urp.shadowDistance = 110f;

            // post-processing: bloom on the bright sun and sparkles, filmic tone mapping, a little
            // extra contrast and colour, and a soft vignette
            var profile = ScriptableObject.CreateInstance<VolumeProfile>();
            var bloom = profile.Add<Bloom>(true);
            bloom.threshold.Override(1.05f); bloom.intensity.Override(0.8f); bloom.scatter.Override(0.65f);
            var tone = profile.Add<Tonemapping>(true);
            tone.mode.Override(TonemappingMode.ACES);
            var colour = profile.Add<ColorAdjustments>(true);
            colour.postExposure.Override(0.15f); colour.contrast.Override(10f); colour.saturation.Override(12f);
            var vignette = profile.Add<Vignette>(true);
            vignette.intensity.Override(0.26f); vignette.smoothness.Override(0.45f);
            var volume = new GameObject("Post-processing").AddComponent<Volume>();
            volume.isGlobal = true;
            volume.profile = profile;
        }
    }
}
