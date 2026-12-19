import {Router} from 'express';import validate from '../../middlewares/validate.middleware.js';import respond from '../../utils/respond.js';import {params,noQuery,schema} from '../map/validation.js';import * as service from './service.js';
const router=Router();
router.patch('/main-roads/:id',validate({params,body:schema.mainPatch,query:noQuery}),respond((p,b)=>service.mainPatch(p.id,b)));
router.post('/milestones/:id/side-roads',validate({params,body:schema.sideCreate,query:noQuery}),respond((p,b)=>service.create(p.id,b),201));
router.patch('/side-roads/:id',validate({params,body:schema.sidePatch,query:noQuery}),respond((p,b)=>service.patch(p.id,b)));
router.post('/side-roads/:id/reparent',validate({params,body:schema.sideReparent,query:noQuery}),respond((p,b)=>service.reparent(p.id,b)));
router.delete('/side-roads/:id',validate({params,query:noQuery}),respond(p=>service.remove(p.id),204));
export default router;
