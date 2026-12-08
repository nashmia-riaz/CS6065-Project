// Place anywhere under Assets/ (e.g. Assets/Scripts/ExperimentSession.cs).
// Reads ?uid=XXX from the page URL, decides the condition, and sends the player to the GEQ at the end.
//
// Usage:
//   if (ExperimentSession.HasPatterns) { /* enable cues, POIs, audio */ }
//   ExperimentSession.FinishAndGoToGEQ();   // call when the player reaches the ship / time runs out

using System;
using System.Runtime.InteropServices;
using UnityEngine;

public static class ExperimentSession
{
    // EDIT: full URL of geq.html on GitHub Pages.
    public const string GeqUrl = "https://YOUR_GITHUB_USERNAME.github.io/YOUR_REPO/geq.html";

    // Used when running in the Unity Editor (no URL). Odd = patterns, even = no patterns.
    public const string EditorTestUid = "001";

#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")]
    private static extern void ExperimentRedirect(string url);
#endif

    public static string Uid { get; private set; }

    // Odd ID -> patterns present. Same rule as conditionFor() in common.js.
    public static bool HasPatterns
    {
        get { return int.TryParse(Uid, out int n) && n % 2 == 1; }
    }

    static ExperimentSession()
    {
        Uid = ReadUrlParam("uid");
        if (string.IsNullOrEmpty(Uid))
        {
            Debug.LogWarning("[Experiment] No uid in URL, using editor test uid " + EditorTestUid);
            Uid = EditorTestUid;
        }
        Debug.Log("[Experiment] uid=" + Uid + " patterns=" + HasPatterns);
    }

    public static string ReadUrlParam(string key)
    {
        string url = Application.absoluteURL;
        if (string.IsNullOrEmpty(url)) return null;

        int q = url.IndexOf('?');
        if (q < 0) return null;

        string query = url.Substring(q + 1);
        int hash = query.IndexOf('#');
        if (hash >= 0) query = query.Substring(0, hash);

        foreach (string pair in query.Split('&'))
        {
            string[] kv = pair.Split(new[] { '=' }, 2);
            if (kv.Length == 2 && kv[0] == key)
                return Uri.UnescapeDataString(kv[1]);
        }
        return null;
    }

    public static void FinishAndGoToGEQ()
    {
        string url = GeqUrl + "?uid=" + Uri.EscapeDataString(Uid);
#if UNITY_WEBGL && !UNITY_EDITOR
        ExperimentRedirect(url);
#else
        Debug.Log("[Experiment] Would redirect to: " + url);
#endif
    }
}
