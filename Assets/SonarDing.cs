using System.Threading;
using UnityEngine;

public class SonarDing : MonoBehaviour
{

    [SerializeField]
    GameObject sonarObject;

    [SerializeField]
    float currentTimer, repeatRate, scaleSpeed = 0;

    [SerializeField]
    SpriteRenderer sonarDingRenderer;

    AudioSource sonarAudioSource;

    bool sonarCreated = false;

    // Start is called once before the first execution of Update after the MonoBehaviour is created
    void Start()
    {
        sonarAudioSource = GetComponent<AudioSource>();
    }

    // Update is called once per frame
    void Update()
    {
        currentTimer += Time.deltaTime;

        if (!sonarCreated && currentTimer > 0 )
        {
            sonarAudioSource.Play();
            sonarCreated = true;
            sonarObject.SetActive(true);
        }

        if (sonarCreated)
        {
            sonarObject.transform.localScale += Vector3.one * scaleSpeed * (repeatRate / currentTimer);
            sonarDingRenderer.color = sonarDingRenderer.color * new Color(1, 1, 1, sonarDingRenderer.color.a - (currentTimer / repeatRate * Time.deltaTime));
        }

        if (currentTimer > repeatRate) { 
            currentTimer = -repeatRate; 
            sonarObject.transform.localScale = Vector3.one;
            sonarObject.SetActive(false);
            sonarCreated =false;
            sonarDingRenderer.color = new Color(sonarDingRenderer.color.r, sonarDingRenderer.color.g, sonarDingRenderer.color.b, 1);
        }
    }
}
