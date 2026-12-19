import {Router} from 'express';import validate from '../../middlewares/validate.middleware.js';import respond from '../../utils/respond.js';import {params,noQuery,schema} from '../map/validation.js';import * as service from './service.js';
const router=Router();
router.post('/milestones',validate({body:schema.milestoneCreate,query:noQuery}),respond((p,b)=>service.create(b),201));
router.patch('/milestones/:id',validate({params,body:schema.milestonePatch,query:noQuery}),respond((p,b)=>service.patch(p.id,b)));
router.post('/milestones/:id/reorder',validate({params,body:schema.reorder,query:noQuery}),respond((p,b)=>service.reorder(p.id,b)));
router.post('/milestones/:id/move',validate({params,body:schema.move,query:noQuery}),respond((p,b)=>service.move(p.id,b)));
router.delete('/milestones/:id',validate({params,query:noQuery}),respond(p=>service.remove(p.id),204));
router.post('/milestones/:id/smart-delete',validate({params,body:schema.smartDelete,query:noQuery}),respond((p,b)=>service.smartDelete(p.id,b),204));
export default router;
