export async function downloadInvoice(id:string,number:string){
 const response=await fetch("/api/customer/invoices/"+encodeURIComponent(id),{cache:"no-store",credentials:"same-origin"});
 if(!response.ok){const data=await response.json().catch(()=>null);throw Error(data?.error||"No se pudo descargar la factura ("+response.status+").");}
 if(!response.headers.get("content-type")?.includes("application/pdf"))throw Error("La respuesta no contiene un PDF. Comprueba tu sesión.");
 const blob=await response.blob();if(!blob.size)throw Error("El PDF está vacío.");
 const url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download=(number||"factura").replace(/[^A-Za-z0-9_-]/g,"_")+".pdf";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
