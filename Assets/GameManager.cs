using TMPro;
using UnityEngine;
using UnityEngine.Networking;
using UnityEngine.SceneManagement;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

public class GameManager : MonoBehaviour
{
    [SerializeField]
    float totalTime = 5 * 60;

    [SerializeField]
    float timer = 0;

    [SerializeField]
    GameObject comeBackLaterMessageCanvas;
    [SerializeField]
    TMP_Text comeBackLaterMessageText;

    [SerializeField]
    bool disablePOIs = false;

    float previousTime = 0;

    [SerializeField]
    Transform player;

    Vector3 previousPlayerPos = Vector3.zero;
    //string url = "martygames.com/?UID=0002";

    [Header("Google Sheets logging")]
    [SerializeField]
    string sheetURL = "https://script.google.com/macros/s/AKfycbwvBEzOd4oq7FiLd7_rabRTVKDEqP1WH8A0T52WIdOgqpQHWTn5DYU-NUxRIR78ulrvAg/exec";
    [SerializeField]
    float sendInterval = 15f;   // seconds between uploads

    private readonly List<string> positions = new List<string>();
    private readonly List<string> interactions = new List<string>();

    string userID = "";

    // Start is called once before the first execution of Update after the MonoBehaviour is created
    void Start()
    {
        Debug.Log("GameManagers in scene: " + FindObjectsByType<GameManager>(FindObjectsSortMode.None).Length);
        if (disablePOIs)
        {
            GameObject[] POIs = GameObject.FindGameObjectsWithTag("POIs");
            foreach (GameObject POI in POIs)
            {
                POI.SetActive(false);
            }
        }

        // Upload buffered rows on a fixed interval
        InvokeRepeating(nameof(Flush), sendInterval, sendInterval);

        userID = GetUrlParameter("uid");

        // In the Editor there is no page URL, so use a placeholder ID for testing
        if (userID == "" && Application.isEditor)
            userID = "editor";

        if (userID == "")
        {
            Debug.LogError("NO USER ID FOUND IN URL");
            return;
        }
        if (IsUserIdEven(userID))
        {
            GameObject[] POIs = GameObject.FindGameObjectsWithTag("POIs");
            foreach (GameObject POI in POIs)
                POI.SetActive(false);
        }
    }

    public static bool IsUserIdEven(string userId)
    {
        if (string.IsNullOrEmpty(userId))
            return false;

        string numericPart = Regex.Replace(userId, @"\D", "");
        Debug.Log("numeric" + numericPart);
        if (int.TryParse(numericPart, out int idNumber))
        {
            Debug.Log("idNumber" + idNumber);
            if (idNumber % 2 == 0)
                return true;
        }

        return false;
    }

    public string GetUrlParameter(string key)
    {
        string url = Application.absoluteURL;

        // Check if the URL contains a query string
        int queryIndex = url.IndexOf('?');
        if (queryIndex == -1 || queryIndex == url.Length - 1)
        {
            return "";
        }

        string queryString = url.Substring(queryIndex + 1);

        // Remove any URL fragment (#section) if present
        int hashIndex = queryString.IndexOf('#');
        if (hashIndex != -1)
        {
            queryString = queryString.Substring(0, hashIndex);
        }

        string[] pairs = queryString.Split('&');
        foreach (string pair in pairs)
        {
            string[] keyValue = pair.Split('=');
            if (keyValue.Length == 2 && string.Equals(keyValue[0], key, System.StringComparison.OrdinalIgnoreCase))
            {
                // Decode URL-encoded characters (e.g., %20 -> space)
                return UnityWebRequest.UnEscapeURL(keyValue[1]);
            }
        }

        return "";
    }

    // ---------- Logging ----------

    // Positions tab: userID | level | x | y | time
    private void SendPlayerPosition()
    {
        Vector3 pos = player.position;
        positions.Add($"[{Q(userID)},{Q(Level())},{Mathf.RoundToInt(pos.x)},{Mathf.RoundToInt(pos.y)},{F(LogTime())}]");
    }

    // Interactions tab: userID | level | objectID | action | x | y | time
    private void LogInteraction(string objectID, string action)
    {
        Vector3 pos = player != null ? player.position : Vector3.zero;
        interactions.Add($"[{Q(userID)},{Q(Level())},{Q(objectID)},{Q(action)},{Mathf.RoundToInt(pos.x)},{Mathf.RoundToInt(pos.y)},{F(LogTime())}]");
    }

    public void OnInteractPOI(GameObject POI)
    {
        Debug.Log("intearction " + POI.transform.name);
        LogInteraction(POI.transform.name, "POIInteraction");
    }

    public void Flush()
    {
        if (positions.Count == 0 && interactions.Count == 0) return;
        string json = "{\"positions\":[" + string.Join(",", positions) + "]," +
                      "\"interactions\":[" + string.Join(",", interactions) + "]}";
        positions.Clear();
        interactions.Clear();
        StartCoroutine(Post(json));
    }

    IEnumerator Post(string json)
    {
        using var req = new UnityWebRequest(sheetURL, "POST");
        req.uploadHandler = new UploadHandlerRaw(Encoding.UTF8.GetBytes(json));
        req.downloadHandler = new DownloadHandlerBuffer();
        req.SetRequestHeader("Content-Type", "text/plain"); // avoids a CORS preflight in WebGL
        yield return req.SendWebRequest();

        if (req.result != UnityWebRequest.Result.Success)
            Debug.LogWarning("Sheet upload failed: " + req.error);
        else
            Debug.Log("Sheet upload: " + req.downloadHandler.text);
    }

    void OnApplicationQuit() => Flush();

    string Level() => SceneManager.GetActiveScene().name;
    float LogTime() => Mathf.Round(Time.timeSinceLevelLoad * 10f) / 10f;
    static string F(float v) => v.ToString(CultureInfo.InvariantCulture);
    static string Q(string s) => "\"" + (s ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"";

    // ---------- Game loop ----------

    // Update is called once per frame
    void Update()
    {
        timer += Time.deltaTime;

        if (timer - previousTime > 3 && Vector3.Distance(previousPlayerPos, player.transform.position) > 5f)
        {
            SendPlayerPosition();
            previousTime = timer;
            previousPlayerPos = player.transform.position;
        }

    }

    [SerializeField]
    GameObject endPanel;
    public void OnInteractShip()
    {
        //check remaining time
        if (timer > totalTime)
        {
            endPanel.SetActive(true);
            LogInteraction("Ship", "EndGame");
            Flush(); // send everything right away, players often close the tab here
        }
        else
        {
            LogInteraction("Ship", "ShipInteractionTooSoon");
            comeBackLaterMessageText.text = "There has been a delay! The ship will leave in about " + (Mathf.Ceil((totalTime - timer) / 60)) + " minutes";
            comeBackLaterMessageCanvas.SetActive(true);
        }
    }
}
