import User from './models/user.model.js';
import Journey from './models/journey.model.js';
import MainRoad from './models/main-road.model.js';
import SideRoad from './models/side-road.model.js';
import Milestone from './models/milestone.model.js';
import Resource from '../features/resources/model.js';

// All model attributes exist before association setup.
// constraints:false prevents Sequelize from inventing FK constraints; migrations enforce them.
User.hasMany(Journey, { as: 'journeys', foreignKey: 'userId', constraints: false });
Journey.belongsTo(User, { as: 'owner', foreignKey: 'userId', constraints: false });

Journey.hasOne(MainRoad, { as: 'mainRoad', foreignKey: 'journeyId', constraints: false });
MainRoad.belongsTo(Journey, { as: 'journey', foreignKey: 'journeyId', constraints: false });

Journey.hasMany(SideRoad, { as: 'sideRoads', foreignKey: 'journeyId', constraints: false });
SideRoad.belongsTo(Journey, { as: 'journey', foreignKey: 'journeyId', constraints: false });

MainRoad.hasMany(Milestone, { as: 'milestones', foreignKey: 'mainRoadId', constraints: false });
Milestone.belongsTo(MainRoad, { as: 'mainRoad', foreignKey: 'mainRoadId', constraints: false });
SideRoad.hasMany(Milestone, { as: 'milestones', foreignKey: 'sideRoadId', constraints: false });
Milestone.belongsTo(SideRoad, { as: 'sideRoad', foreignKey: 'sideRoadId', constraints: false });

Milestone.hasMany(SideRoad, { as: 'outgoingRoads', foreignKey: 'originMilestoneId', constraints: false });
SideRoad.belongsTo(Milestone, { as: 'origin', foreignKey: 'originMilestoneId', constraints: false });
Milestone.hasMany(SideRoad, { as: 'incomingRoads', foreignKey: 'destinationMilestoneId', constraints: false });
SideRoad.belongsTo(Milestone, { as: 'destination', foreignKey: 'destinationMilestoneId', constraints: false });

Milestone.hasMany(Resource, { as: 'resources', foreignKey: 'milestoneId', constraints: false });
Resource.belongsTo(Milestone, { as: 'milestone', foreignKey: 'milestoneId', constraints: false });

export { User, Journey, MainRoad, SideRoad, Milestone, Resource };
