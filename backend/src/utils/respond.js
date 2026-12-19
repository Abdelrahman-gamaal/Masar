export default function respond(fn,code=200){
 return async(req,res)=>{
   const {params={},query={},body={}}=req.validated||{};
   const data=await fn(params,body,query,req);
   if(code===204)return res.status(204).end();
   return res.status(code).json({success:true,data});
 };
}
