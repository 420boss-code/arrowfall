// The map's layout – heights, the open field, spawn points, trees and bushes – generated exactly as
// the web game does (src/world/Terrain.js and Forest.js), from the same seed and in the same order.
// Note: the web game is right-handed and Unity left-handed; coordinates are copied as they are, so
// seen from above the Unity map is the web map's mirror image (north and south swapped).
using System;
using System.Collections.Generic;
using UnityEngine;

namespace Arrowfall
{
    public struct TreeSpot { public float x, y, z, trunkR, trunkH, canopyY, canopyH, canopyW, rot; public bool pine; }
    public struct BushSpot { public float x, y, z, r, h, rot; }

    public sealed class WorldLayout
    {
        // CONFIG.map / CONFIG.forest / CONFIG.teams from src/config.js
        public const float Size = 300f, FieldRadius = 40f, FieldEdgeSoftness = 6f, TerrainAmplitude = 2.2f;
        public const uint Seed = 1337;
        const double TreeSpacing = 4.6, TreeDensity = 0.82, BushDensity = 0.55;
        const int TeamSize = 20; const double SpawnX = 118, SpawnSpread = 22;

        public readonly float Half = Size / 2f;
        readonly ValueNoise2D noise = new ValueNoise2D(Seed), noise2 = new ValueNoise2D(Seed + 7);
        readonly Mulberry32 rand = new Mulberry32(Seed + 3);

        public readonly List<TreeSpot> Trees = new List<TreeSpot>();
        public readonly List<BushSpot> Bushes = new List<BushSpot>();
        public readonly List<Vector3> RedSpawns = new List<Vector3>(), BlueSpawns = new List<Vector3>();

        public WorldLayout()
        {
            MakeSpawnPoints();
            Place();
        }

        // 0 in the open field, 1 in the forest
        public double ForestFactor(double x, double z) => MathX.Smoothstep(FieldRadius - 1, FieldRadius + FieldEdgeSoftness, Math.Sqrt(x * x + z * z));
        public bool IsField(double x, double z) => x * x + z * z < FieldRadius * FieldRadius;

        public float Height(double x, double z)
        {
            double f = ForestFactor(x, z);
            double n = noise.Sample(x / 38, z / 38) + 0.5 * noise.Sample(x / 14, z / 14);
            double fieldRoll = 0.25 * noise2.Sample(x / 22, z / 22);
            double edge = Math.Max(Math.Abs(x), Math.Abs(z));
            double rim = MathX.Smoothstep(Half - 25, Half, edge) * 4;
            return (float)(f * TerrainAmplitude * n + (1 - f) * fieldRoll + rim);
        }

        // colour noise used for the ground texture (the web game's second noise field)
        public double ColourNoise(double x, double z) => noise2.Sample(x, z);
        public double ColourNoiseA(double x, double z) => noise.Sample(x, z);

        void MakeSpawnPoints()
        {
            foreach (var (list, sx) in new[] { (RedSpawns, -SpawnX), (BlueSpawns, SpawnX) })
            {
                for (int i = 0; i < TeamSize; i++)
                {
                    int row = i % 5, col = i / 5;
                    double z = (row - 2) * (SpawnSpread / 4) * 1.6 + (rand.Next() - 0.5) * 2;
                    double x = sx + Math.Sign(sx) * (col * 3.2) + (rand.Next() - 0.5) * 1.5;
                    list.Add(new Vector3((float)x, 0, (float)z));
                }
            }
        }

        bool NearSpawn(double x, double z, double r)
        {
            foreach (var list in new[] { RedSpawns, BlueSpawns })
                foreach (var p in list)
                {
                    double dx = p.x - x, dz = p.z - z;
                    if (dx * dx + dz * dz < r * r) return true;
                }
            return false;
        }

        void Place()
        {
            double sp = TreeSpacing, lim = Half - 2;
            for (double gx = -lim; gx < lim; gx += sp)
            {
                for (double gz = -lim; gz < lim; gz += sp)
                {
                    double x = gx + (rand.Next() - 0.5) * sp * 0.9;
                    double z = gz + (rand.Next() - 0.5) * sp * 0.9;
                    double ff = ForestFactor(x, z);
                    if (rand.Next() > TreeDensity * ff * ff)
                    {
                        if (ff > 0.5 && rand.Next() < BushDensity * 0.6) AddBush(x + 1, z - 1);
                        continue;
                    }
                    if (NearSpawn(x, z, 2.2)) continue;
                    double y = Height(x, z);
                    bool pine = rand.Next() < 0.55;
                    double scale = 0.75 + rand.Next() * 0.6;
                    double trunkR = (pine ? 0.22 : 0.3) * scale * (0.8 + rand.Next() * 0.4);
                    double trunkH = (pine ? 3.0 : 4.2) * scale;
                    double canopyH = (pine ? 9 : 5.5) * scale;
                    double canopyW = (pine ? 4.2 : 6.5) * scale * (0.85 + rand.Next() * 0.3);
                    double canopyY = pine ? y + Math.Max(2.4, trunkH) : y + Math.Max(3.1, trunkH) + canopyH * 0.25;
                    Trees.Add(new TreeSpot
                    {
                        x = (float)x, y = (float)y, z = (float)z, pine = pine, trunkR = (float)trunkR,
                        trunkH = (float)((canopyY - y) + canopyH * (pine ? 0.6 : 0.3)),
                        canopyY = (float)canopyY, canopyH = (float)canopyH, canopyW = (float)canopyW, rot = (float)(rand.Next() * Math.PI * 2),
                    });
                    if (rand.Next() < BushDensity) AddBush(x + (rand.Next() - 0.5) * 3, z + (rand.Next() - 0.5) * 3);
                }
            }
        }

        void AddBush(double x, double z)
        {
            if (Math.Abs(x) > Half - 3 || Math.Abs(z) > Half - 3) return;
            if (NearSpawn(x, z, 2)) return;
            if (ForestFactor(x, z) < 0.4) return;
            double r = 0.7 + rand.Next() * 0.8;
            double h = r * (0.7 + rand.Next() * 0.3);
            double rot = rand.Next() * 6.28;
            Bushes.Add(new BushSpot { x = (float)x, y = Height(x, z), z = (float)z, r = (float)r, h = (float)h, rot = (float)rot });
        }
    }
}
