import {NextResponse} from "next/server";
export async function POST(){return NextResponse.json({error:"Esta pasarela ya no admite nuevas contrataciones.",checkoutUrl:"/checkout"},{status:410});}
