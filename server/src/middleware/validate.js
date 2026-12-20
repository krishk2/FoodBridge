export default schema=>(req,_res,next)=>{const p=schema.safeParse(req.body);if(!p.success)return next(p.error);req.body=p.data;next()};
