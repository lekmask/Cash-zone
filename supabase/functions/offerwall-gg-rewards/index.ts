import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { classifyOfferwallTestFlag, offerwallSignaturePayload, safeEqualOfferwallHex, signOfferwallPostback } from "../_shared/offerwall-gg-signature.ts";
const text=(body:string,status=200)=>new Response(body,{status,headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store"}});
function isUuid(value:string){return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);}
function single(params:URLSearchParams,key:string){const values=params.getAll(key);return values.length===1?values[0]:"";}
Deno.serve(async(req:Request)=>{
  if(req.method!=="GET"&&req.method!=="POST")return text("METHOD_NOT_ALLOWED",405);
  const secret=Deno.env.get("OFFERWALL_GG_SECRET_KEY"),url=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!secret||!url||!serviceKey)return text("NOT_CONFIGURED",503);
  try{
    let params:URLSearchParams;
    if(req.method==="GET")params=new URL(req.url).searchParams;
    else{if(!(req.headers.get("content-type")||"").toLowerCase().includes("application/x-www-form-urlencoded"))return text("UNSUPPORTED_CONTENT_TYPE",415);params=new URLSearchParams(await req.text());}
    const required=["userId","transactionId","currencyAmount","status","test","signature"];
    if(required.some(key=>params.getAll(key).length!==1))return text("INVALID_PARAMETERS",400);
    const userRef=single(params,"userId"),tx=single(params,"transactionId"),raw=single(params,"currencyAmount"),status=single(params,"status"),test=single(params,"test"),signature=single(params,"signature");
    if(!isUuid(userRef)||!/^[A-Za-z0-9._:-]{8,128}$/.test(tx))return text("INVALID_IDENTITY",400);
    if(!/^-?(?:0|[1-9]\d*)(?:\.\d{1,4})?$/.test(raw))return text("INVALID_AMOUNT",400);
    const amount=Number(raw);if(!Number.isFinite(amount)||Math.abs(amount)>1000000)return text("INVALID_AMOUNT",400);
    if(status!=="credited"&&status!=="reversed")return text("INVALID_STATUS",400);
    if((status==="credited"&&amount<=0)||(status==="reversed"&&amount>=0))return text("INVALID_AMOUNT_SIGN",400);
    // Provider contract signs only userId:transactionId:currencyAmount; "test" is unsigned.
    // Keep the canonical digest compatible and never send test=1 to the reward RPC.
    const expected=await signOfferwallPostback(secret,offerwallSignaturePayload(userRef,tx,raw));
    if(!safeEqualOfferwallHex(signature,expected))return text("INVALID_SIGNATURE",403);
    const testMode=classifyOfferwallTestFlag(test);
    if(testMode==="test")return text("OK",200);
    if(testMode!=="live")return text("INVALID_TEST_FLAG",400);
    const service=createClient(url,serviceKey,{auth:{persistSession:false}});
    const {error}=await service.rpc("apply_offerwall_gg_reward",{p_user_ref:userRef,p_transaction_id:tx,p_status:status,p_currency_amount:raw,p_offer_id:single(params,"offerId")||null,p_offer_name:single(params,"offerName")||null,p_goal_id:single(params,"goalId")||null,p_currency_name:single(params,"currencyName")||null});
    if(error){console.error("Offerwall.GG reward processing failed",error.message);return text("REWARD_PROCESSING_FAILED",500);}
    return text("OK",200);
  }catch(error){console.error("Offerwall.GG callback failed",error instanceof Error?error.message:"unknown error");return text("INVALID_CALLBACK",400);}
});
