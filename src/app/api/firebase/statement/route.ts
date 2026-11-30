import { NextRequest } from "next/server";
import { statementPost } from "@/lib/statement/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){return statementPost(request,false);}
