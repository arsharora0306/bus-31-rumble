import {create} from 'zustand'
export const cameraNames=['CAM_BROADCAST','CAM_DYNAMIC','CAM_CLOSE','CAM_TOP'] as const
export type CameraName=typeof cameraNames[number]
export const cameraMarkers:Record<CameraName,[number,number,number]>={
  CAM_BROADCAST:[0,3.15,6.6],CAM_DYNAMIC:[-3.4,2.3,5.2],CAM_CLOSE:[0,2.2,4.4],CAM_TOP:[0,8.5,4.5],
}
export const useCameraMode=create<{index:number}>(()=>({index:0}))
export const cycleCamera=()=>useCameraMode.setState(s=>({index:(s.index+1)%cameraNames.length}))

export const cameraLabels=['BROADCAST','3/4 ACTION','CLOSE-UP','ARENA OVERVIEW'] as const
