// Seeded randomness and value noise, ported line for line from the web game (src/core/utils.js),
// so the same seed grows the same forest in Unity as in the browser.
using System;

namespace Arrowfall
{
    /// <summary>mulberry32: a tiny 32-bit generator. Next() returns a double in [0, 1).</summary>
    public sealed class Mulberry32
    {
        uint a;
        public Mulberry32(uint seed) { a = seed; }

        public double Next()
        {
            unchecked
            {
                a += 0x6D2B79F5u;
                uint t = a;
                t = (t ^ (t >> 15)) * (t | 1u);
                t ^= t + (t ^ (t >> 7)) * (t | 61u);
                return (t ^ (t >> 14)) / 4294967296.0;
            }
        }
    }

    /// <summary>2D value noise in [-1, 1] with smoothstep interpolation (makeNoise2D).</summary>
    public sealed class ValueNoise2D
    {
        readonly byte[] perm = new byte[512];
        readonly float[] vals = new float[256]; // a Float32Array in the web version

        public ValueNoise2D(uint seed)
        {
            var rand = new Mulberry32(seed);
            for (int i = 0; i < 256; i++) { perm[i] = (byte)i; vals[i] = (float)rand.Next(); }
            for (int i = 255; i > 0; i--)
            {
                int j = (int)Math.Floor(rand.Next() * (i + 1));
                (perm[i], perm[j]) = (perm[j], perm[i]);
            }
            for (int i = 0; i < 256; i++) perm[i + 256] = perm[i];
        }

        double V(int x, int y) => vals[perm[(x & 255) + perm[y & 255]]];
        static double Lerp(double a, double b, double t) => a + (b - a) * t;

        public double Sample(double x, double y)
        {
            int xi = (int)Math.Floor(x), yi = (int)Math.Floor(y);
            double xf = x - xi, yf = y - yi;
            double u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
            double a = V(xi, yi), b = V(xi + 1, yi), c = V(xi, yi + 1), d = V(xi + 1, yi + 1);
            return Lerp(Lerp(a, b, u), Lerp(c, d, u), w) * 2 - 1;
        }
    }

    public static class MathX
    {
        public static double Clamp01(double x) => x < 0 ? 0 : x > 1 ? 1 : x;
        public static double Smoothstep(double a, double b, double x) { double t = Clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
    }
}
