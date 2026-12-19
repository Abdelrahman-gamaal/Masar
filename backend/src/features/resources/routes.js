import {Router} from 'express';import validate from '../../middlewares/validate.middleware.js';import respond from '../../utils/respond.js';import {params,noQuery,schema} from '../map/validation.js';import * as service from './service.js';
const router=Router();
router.post('/milestones/:id/resources',validate({params,body:schema.resourceCreate,query:noQuery}),respond((p,b)=>service.create(p.id,b),201));
router.patch('/resources/:id',validate({params,body:schema.resourcePatch,query:noQuery}),respond((p,b)=>service.patch(p.id,b)));
router.delete('/resources/:id',validate({params,query:noQuery}),respond(p=>service.remove(p.id),204));
router.patch('/milestones/:id/resources/order',validate({params,body:schema.resourceOrder,query:noQuery}),respond((p,b)=>service.order(p.id,b)));
export default router;
