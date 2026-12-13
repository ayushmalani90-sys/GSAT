import { NextResponse } from "next/server";
import { runCrossMetalRegimeTests } from "../../../../lib/cross-metal-regime-tests";
export async function GET(){
 try{return NextResponse.json({ok:true,...runCrossMetalRegimeTests(),generatedAt:new Date().toISOString()});}
 catch(error){return NextResponse.json({ok:false,error:error instanceof Error?error.message:"Cross-metal regime validation failed"},{status:500});}
}
