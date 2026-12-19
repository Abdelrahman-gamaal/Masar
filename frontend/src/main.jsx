import React from 'react';
import {createRoot} from 'react-dom/client';
import {createBrowserRouter,RouterProvider,Link} from 'react-router-dom';
import '@xyflow/react/dist/style.css';
import './styles.css';
import Journeys from './features/journeys/Page.jsx';
import Dashboard from './features/dashboard/Page.jsx';
import MapPage from './features/map/Page.jsx';

class ErrorBoundary extends React.Component{
 state={hasError:false};
 static getDerivedStateFromError(){return {hasError:true}}
 render(){return this.state.hasError?<main className="page"><h1>Something went wrong</h1><button onClick={()=>location.reload()}>Reload</button></main>:this.props.children}
}
const router=createBrowserRouter([
 {path:'/',element:<Journeys/>},
 {path:'/journeys',element:<Journeys/>},
 {path:'/journeys/:id',element:<MapPage/>},
 {path:'/dashboard',element:<Dashboard/>},
 {path:'*',element:<main className="page"><h1>Page not found</h1><Link to="/">Back to journeys</Link></main>}
]);
createRoot(document.getElementById('root')).render(<ErrorBoundary><RouterProvider router={router}/></ErrorBoundary>);
