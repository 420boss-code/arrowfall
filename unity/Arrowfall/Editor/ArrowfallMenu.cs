// Editor helpers: an Arrowfall menu to make the scene and install glTFast, and a one-time offer to
// install glTFast (it imports the tree and bush models in Resources/Models).
using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace Arrowfall.EditorTools
{
    [InitializeOnLoad]
    public static class ArrowfallMenu
    {
        const string ScenePath = "Assets/Arrowfall/Scenes/Arrowfall.unity";
        const string AskedKey = "Arrowfall.AskedGltf";

        static ArrowfallMenu()
        {
            EditorApplication.delayCall += () =>
            {
                if (HasGltf() || EditorPrefs.GetBool(AskedKey)) return;
                EditorPrefs.SetBool(AskedKey, true);
                if (EditorUtility.DisplayDialog("Arrowfall",
                    "Install glTFast so Unity can import the tree and bush models? Without it the forest uses simple cones and spheres.",
                    "Install", "Not now")) InstallGltf();
            };
        }

        static bool HasGltf() => AppDomain.CurrentDomain.GetAssemblies().Any(a => a.GetType("GLTFast.GltfImport") != null);

        [MenuItem("Arrowfall/Install glTFast (tree models)")]
        public static void InstallGltf()
        {
            UnityEditor.PackageManager.Client.Add("com.unity.cloud.gltfast");
            Debug.Log("Arrowfall: installing glTFast. The models in Assets/Arrowfall/Resources/Models import once it finishes.");
        }

        [MenuItem("Arrowfall/Create Forest Scene")]
        public static void CreateScene()
        {
            if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            new GameObject("Arrowfall").AddComponent<ArrowfallGame>();
            Directory.CreateDirectory(Path.GetDirectoryName(ScenePath));
            EditorSceneManager.SaveScene(scene, ScenePath);
            var list = EditorBuildSettings.scenes.ToList();
            if (!list.Any(s => s.path == ScenePath)) { list.Insert(0, new EditorBuildSettingsScene(ScenePath, true)); EditorBuildSettings.scenes = list.ToArray(); }
            EditorUtility.DisplayDialog("Arrowfall", "The forest scene is ready. Press Play, then click in the Game view to take control.", "OK");
        }
    }
}
