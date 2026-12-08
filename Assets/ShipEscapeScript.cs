using UnityEngine;

public class ShipEscapeScript : MonoBehaviour
{
    public void OnEnd()
    {
        ExperimentSession.FinishAndGoToGEQ();
    }
}
