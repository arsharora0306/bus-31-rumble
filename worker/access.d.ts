export type GateEnv = {GAME_PASSWORD?:string,GAME_SESSION_KEY?:string}
export function hasPass(request:Request,env:GateEnv):Promise<boolean>
export function access(request:Request,env:GateEnv,client?:string):Promise<Response>
