using TMPro;
using UnityEngine;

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
    }

    // Update is called once per frame
    void Update()
    {
        timer += Time.deltaTime;
    }

    public void OnInteractShip()
    {
        //check remaining time
        if(timer > totalTime)
        {
            //TODO: exit experiment
        }
        else
        {
            comeBackLaterMessageText.text = "There has been a delay! The ship will leave in about " + (Mathf.Ceil((totalTime - timer) / 60)) + " minutes";
            comeBackLaterMessageCanvas.SetActive(true);
        }
    }
}
