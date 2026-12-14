import { NextResponse } from "next/server";
import { runMarketBehaviourTests } from "../../../../lib/market-behaviour-tests";
export const dynamic="force-dynamic";
export async function GET(){
 try{return NextResponse.json({ok:true,phase:11,name:"Historical Market Behaviour & Volatility Analysis",tests:runMarketBehaviourTests()},{headers:{"Cache-Control":"no-store, max-age=0"}});}
 catch(error){return NextResponse.json({ok:false,phase:11,error:error instanceof Error?error.message:"Phase 11 validation failed"},{status:500,headers:{"Cache-Control":"no-store, max-age=0"}});}
}
