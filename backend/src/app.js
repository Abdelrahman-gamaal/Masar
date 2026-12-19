import express from 'express';
import requestLogger from './middlewares/request-logger.middleware.js';
import notFound from './middlewares/not-found.middleware.js';
import errorHandler from './middlewares/error.middleware.js';
import journeys from './features/journeys/routes.js';
import roads from './features/roads/routes.js';
import milestones from './features/milestones/routes.js';
import resources from './features/resources/routes.js';
import map from './features/map/routes.js';
import dashboard from './features/dashboard/routes.js';
export default function createApp(){
 const app=express();app.disable('x-powered-by');
 app.use(requestLogger);app.use(express.json({limit:'5mb'}));
 app.use('/api/v1',journeys,roads,milestones,resources,map,dashboard);
 app.use(notFound);app.use(errorHandler);return app;
}
