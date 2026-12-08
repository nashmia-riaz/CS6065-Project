using TMPro;
using UnityEngine;
using GameAnalyticsSDK;
using System.Text.RegularExpressions;
using System.Collections.Generic;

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
    string userID = "";

    // Start is called once before the first execution of Update after the MonoBehaviour is created
    void Start()
    {
        if (disablePOIs) {
            GameObject[] POIs = GameObject.FindGameObjectsWithTag("POIs");
            foreach (GameObject POI in POIs)
            {
                POI.SetActive(false);
            }
        }

        GameAnalytics.Initialize();

        userID = GetUrlParameter("uid");
        if (userID == "") {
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
        Debug.Log("numeric"+numericPart);
        if (int.TryParse(numericPart, out int idNumber))
        {
            Debug.Log("idNumber" + idNumber);
            if(idNumber % 2 == 0)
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
            if (keyValue.Length == 2 && keyValue[0] == key)
            {
                // Decode URL-encoded characters (e.g., %20 -> space)
                return UnityEngine.Networking.UnityWebRequest.UnEscapeURL(keyValue[1]);
            }
        }

        return "";
    }
    private void SendPlayerPosition()
    {
        Vector3 pos = player.position;

        string eventId = $"PlayerPosition";
        var fields = new Dictionary<string, object>
        {
            { "userID", userID },
            { "x", Mathf.RoundToInt(pos.x) },
            { "y", Mathf.RoundToInt(pos.y) },
            { "time", Mathf.Round(Time.timeSinceLevelLoad * 10f) / 10f } 
        };


        GameAnalytics.NewDesignEvent(eventId, fields);
    }

    public void OnInteractPOI(GameObject POI)
    {
        var fields = new Dictionary<string, object>
        {
            { "userID", userID },
            { "POI", POI.transform.name },
            { "time", Mathf.Round(Time.timeSinceLevelLoad * 10f) / 10f } 
        };


        GameAnalytics.NewDesignEvent("POIInteraction", fields);
    }

    // Update is called once per frame
    void Update()
    {
        timer += Time.deltaTime;

        if(timer - previousTime > 1 && Vector3.Distance(previousPlayerPos, player.transform.position) > 3f)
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
        if(timer > totalTime)
        {
            endPanel.SetActive(true);
            GameAnalytics.NewDesignEvent($"EndGame:" + timer);
        }
        else
        {
            GameAnalytics.NewDesignEvent($"ShipInteractionTooSoon:" + timer);
            comeBackLaterMessageText.text = "There has been a delay! The ship will leave in about " + (Mathf.Ceil((totalTime - timer) / 60)) + " minutes";
            comeBackLaterMessageCanvas.SetActive(true);
        }
    }
}
