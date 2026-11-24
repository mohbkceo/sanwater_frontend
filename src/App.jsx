import React from 'react'
import './App.css'
import { Routes, Route, Navigate } from 'react-router-dom'
import Main from './routes/main'
import HiringPage from './routes/HiringPage'
import JobApplicationPage from './routes/JobApplicationPage'
import { About, ContactSales, ProductsViewList } from './routes'
import { ABOUT, CONTACTSALES, LEGACY_CONTACTSALES, LANDINGPRODUCT, mainSanWaterRoute, PRODUCTS, PRODUCTVIEWDETAIL, NEWS, COMPARE, FAVORITES } from './configs/routes/routesConfig'
import ProductDetailedPage from './routes/products/ProductDetailedPage'
import ComparePage from './routes/products/ComparePage'
import FavoritesPage from './routes/products/FavoritesPage'
import NewsListingPage from './routes/news/NewsListingPage'
import NewsArticlePage from './routes/news/NewsArticlePage'
import {useAnalytics} from './hooks/useAnalytics'
import LandingProduct from './routes/extra_routes/LandingProduct'

const SanWaterGroupMain = React.lazy(() => import("./routes/sanwatergroup/main"));

function App() {
  
  useAnalytics();
  
  return (
      <Routes>
         <Route path="/" element={<Main />} />
         {/* E-commerce products have no public listing; each is reachable only
             through its landing page. Old /shop links land on the catalog. */}
         <Route path="/shop" element={<Navigate to={PRODUCTS} replace />} />
         <Route path="/hiring" element={<HiringPage />} />
         <Route path="/hiring/:id/apply" element={<JobApplicationPage />} />
         <Route path={ABOUT} element={<About />}/>
         <Route path={PRODUCTS} element={<ProductsViewList />}/>
         <Route path={COMPARE} element={<ComparePage />}/>
         <Route path={FAVORITES} element={<FavoritesPage />}/>
         <Route path={PRODUCTVIEWDETAIL} element={<ProductDetailedPage />}/>
         <Route path={LANDINGPRODUCT} element={<LandingProduct />}/>
         <Route path={CONTACTSALES} element={<ContactSales />}/>
         <Route path={LEGACY_CONTACTSALES} element={<ContactSales />}/>
         <Route path={NEWS} element={<NewsListingPage />}/>
         <Route path="/news/:slug" element={<NewsArticlePage />}/>
         <Route path={mainSanWaterRoute + '/*'} element={<React.Suspense fallback={null}><SanWaterGroupMain /></React.Suspense>} />
      </Routes>
    
  )
}

export default App
