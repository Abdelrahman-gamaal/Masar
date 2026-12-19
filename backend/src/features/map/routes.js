import {Router} from 'express';import validate from '../../middlewares/validate.middleware.js';import respond from '../../utils/respond.js';import {params,noQuery} from './validation.js';import * as service from './service.js';
const router=Router();
router.get('/journeys/:id/map',validate({params,query:noQuery}),respond(p=>service.get(p.id)));
router.post('/journeys/:id/map/restore',validate({params,query:noQuery}),respond((p,b,q,req)=>service.restore(p.id,req.body)));
export default router;
