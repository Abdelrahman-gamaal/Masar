import {Router} from 'express';import validate from '../../middlewares/validate.middleware.js';import respond from '../../utils/respond.js';import {noQuery} from '../map/validation.js';import {get} from './service.js';
const router=Router();router.get('/dashboard',validate({query:noQuery}),respond(get));export default router;
