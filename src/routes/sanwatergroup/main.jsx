import { SANWATERGROUPROUTES, commerceRoutes } from '@/configs/routes/routesConfig'
import { PERMISSIONS } from '@/configs/permissions'
import React from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import CreateProductPage from './products/sections/CreateProductPage'
import EditProductPage from './products/sections/EditProductPage'
import ProductsListPage from './products/ProductsList'
import FamiliesControlPage from './products/families/FamiliesControlPage'
import LoginPage from './auth/login/login'
import CreateAdminPage from './auth/register/register'
import Analytics from './dashboard/pages/Analytics'
import Home from './dashboard/pages/Home'
import AttentionCenter from './dashboard/pages/AttentionCenter'
import SubjectExplorer from './dashboard/pages/SubjectExplorer'
import ApplicationsPage from './dashboard/pages/ApplicationsPage'
import Content from './dashboard/pages/Content'
import Settings from './dashboard/pages/Settings'
import UserManagement from './dashboard/pages/UserManagement'
import ActivityLogs from './dashboard/pages/ActivityLogs'
import HiringManagement from './dashboard/pages/HiringManagement'
import ContactSubmissions from './dashboard/pages/ContactSubmissions'
import DashboardLayout from '@/layouts/DashboardLayout'
import EditSalesPage from './dashboard/pages/EditSales'
import NewsManagementPage from './dashboard/pages/News/NewsManagementPage'
import UserProfile from './dashboard/pages/UserProfile'
import B2BQuotationsPage from './dashboard/pages/B2BQuotationsPage'
import PermissionGuard from '@/components/shared_uis/PermissionGuard'
import ShippingPricesPage from './products/ShippingPricesPage'
import { Orders, OrderDetails, NewOrder, EditOrder, EditDraft } from './ecommerce/Orders'
import { Customers, CustomerDetail, Settings as CommerceSettings } from './ecommerce/Operations'
import CommerceImports from './ecommerce/Imports'
import { commerce } from '@/services/ecommerce'
import { useReport } from '@/components/dashboard/intelligence/useReport'
import { ErrorState } from '@/components/dashboard/intelligence/ui'
import { usePermissions } from '@/hooks/usePermissions'
import { analyticsDomainPermissions } from '@/components/dashboard/intelligence/routing'
import { CommerceEntry } from '@/components/dashboard/Sidebar'

const IntelligenceDomain = React.lazy(() => import('./dashboard/pages/IntelligenceDomain'))
const SubjectIntelligence = React.lazy(() => import('./dashboard/pages/SubjectIntelligence'))
const CommerceAnalytics = React.lazy(() => import('./ecommerce/CommerceAnalytics'))
// Operations workspaces (loaded on demand).
const ActionCenter = React.lazy(() => import('./ecommerce/ActionCenter'))
const Confirmation = React.lazy(() => import('./ecommerce/Confirmation'))
const Logistics = React.lazy(() => import('./ecommerce/Logistics'))
const ManifestPrint = React.lazy(() => import('./ecommerce/Logistics').then((m) => ({ default: m.ManifestPrint })))
const Returns = React.lazy(() => import('./ecommerce/Returns'))
const ReturnDetail = React.lazy(() => import('./ecommerce/Returns').then((m) => ({ default: m.ReturnDetail })))
const Settlements = React.lazy(() => import('./ecommerce/Settlements'))
const NewSettlement = React.lazy(() => import('./ecommerce/Settlements').then((m) => ({ default: m.NewSettlement })))
const SettlementDetail = React.lazy(() => import('./ecommerce/Settlements').then((m) => ({ default: m.SettlementDetail })))
const Drafts = React.lazy(() => import('./ecommerce/Drafts'))
const Abandoned = React.lazy(() => import('./ecommerce/Drafts').then((m) => ({ default: m.Abandoned })))
const Inventory = React.lazy(() => import('./ecommerce/Inventory'))
const Discounts = React.lazy(() => import('./ecommerce/Discounts'))
const Marketing = React.lazy(() => import('./ecommerce/Marketing'))
const catalogRead = [PERMISSIONS.PRODUCTS.VIEW, PERMISSIONS.PRODUCTS.MANAGE]


const CreateEditNewsPage = React.lazy(() => import('./dashboard/pages/News/CreateEditNewsPage'))
const routeFallback = <div className="h-24 motion-safe:animate-pulse rounded-lg bg-slate-100" aria-busy="true" />
const lazyPage = (Component, permission) => {
  const page = <React.Suspense fallback={routeFallback}><Component /></React.Suspense>
  return permission ? <PermissionGuard permission={permission}>{page}</PermissionGuard> : page
}
const E = PERMISSIONS.ECOMMERCE

function BusinessReport() {
  const { domain } = useParams()
  if (!Object.hasOwn(analyticsDomainPermissions, domain)) return <Navigate to={SANWATERGROUPROUTES.home.fullPath} replace />
  return (
    <PermissionGuard permission={analyticsDomainPermissions[domain]}>
      <React.Suspense fallback={routeFallback}><IntelligenceDomain /></React.Suspense>
    </PermissionGuard>
  )
}

function LegacyCommerceReports() {
  const { search } = useLocation()
  return <Navigate to={commerceRoutes.analytics + search} replace />
}

function LegacyCommerceProducts({ create = false }) {
  const { search } = useLocation()
  const params = new URLSearchParams(search)
  if (!params.has('isEcommerce')) params.set('isEcommerce', 'true')
  const { list, create: newProduct } = SANWATERGROUPROUTES.products
  return <Navigate to={{ pathname: create ? newProduct.fullPath : list.fullPath, search: params.toString() }} replace />
}

function LegacyCommerceProduct() {
  const { id } = useParams()
  const { can } = usePermissions()
  const product = useReport(() => commerce(`/catalog/${encodeURIComponent(id)}`), id)
  if (product.loading) return routeFallback
  if (product.error && product.error.status !== 404) return <ErrorState retry={product.retry} />
  if (!product.data?.serialNumber) return <LegacyCommerceProducts />
  const { edit, list } = SANWATERGROUPROUTES.products
  const params = new URLSearchParams(can(PERMISSIONS.PRODUCTS.MANAGE)
    ? { serialNumber: product.data.serialNumber }
    : { search: product.data.serialNumber })
  return <Navigate to={{ pathname: params.has('serialNumber') ? edit.fullPath : list.fullPath, search: params.toString() }} replace />
}

function SanWaterGroupMain() {
  return (
    <Routes>
        <Route path='/*' element={<DashboardLayout />}>
        <Route index element={<Home />} />
        <Route path="ecommerce" element={<CommerceEntry />} />
        <Route path="ecommerce/analytics" element={<PermissionGuard permission={[PERMISSIONS.ECOMMERCE.REPORTS, PERMISSIONS.ANALYTICS.PRODUCTS]}><React.Suspense fallback={routeFallback}><CommerceAnalytics /></React.Suspense></PermissionGuard>} />
        <Route path="ecommerce/orders" element={<PermissionGuard permission={PERMISSIONS.ECOMMERCE.VIEW}><Orders /></PermissionGuard>} />
        <Route path="ecommerce/orders/new" element={<PermissionGuard permission={PERMISSIONS.ECOMMERCE.CREATE}><NewOrder /></PermissionGuard>} />
        <Route path="ecommerce/orders/:id" element={<PermissionGuard permission={PERMISSIONS.ECOMMERCE.VIEW}><OrderDetails /></PermissionGuard>} />
        <Route path="ecommerce/orders/:id/edit" element={<PermissionGuard permission={PERMISSIONS.ECOMMERCE.EDIT}><EditOrder /></PermissionGuard>} />
        <Route path="ecommerce/products" element={<LegacyCommerceProducts />} />
        <Route path="ecommerce/products/new" element={<LegacyCommerceProducts create />} />
        <Route path="ecommerce/products/:id" element={<PermissionGuard permission={catalogRead}><LegacyCommerceProduct /></PermissionGuard>} />
        <Route path="ecommerce/customers" element={<PermissionGuard permission={PERMISSIONS.ECOMMERCE.CUSTOMERS}><Customers /></PermissionGuard>} />
        <Route path="ecommerce/customers/:id" element={<PermissionGuard permission={PERMISSIONS.ECOMMERCE.CUSTOMERS}><CustomerDetail /></PermissionGuard>} />
        <Route path="ecommerce/imports" element={<PermissionGuard permission={PERMISSIONS.ECOMMERCE.IMPORT}><CommerceImports /></PermissionGuard>} />
        <Route path="ecommerce/reports" element={<LegacyCommerceReports />} />
        <Route path="ecommerce/settings" element={<PermissionGuard permission={PERMISSIONS.ECOMMERCE.VIEW}><CommerceSettings /></PermissionGuard>} />
        <Route path="ecommerce/actions" element={lazyPage(ActionCenter, E.VIEW)} />
        <Route path="ecommerce/confirmation" element={lazyPage(Confirmation, E.CONFIRM)} />
        <Route path="ecommerce/shipping" element={lazyPage(Logistics, [E.SHIP, E.FULFILL])} />
        <Route path="ecommerce/shipping/manifests/:id" element={lazyPage(ManifestPrint, E.VIEW)} />
        <Route path="ecommerce/returns" element={lazyPage(Returns, E.VIEW)} />
        <Route path="ecommerce/returns/:id" element={lazyPage(ReturnDetail, E.VIEW)} />
        <Route path="ecommerce/settlements" element={lazyPage(Settlements, E.FINANCE)} />
        <Route path="ecommerce/settlements/new" element={lazyPage(NewSettlement, E.FINANCE)} />
        <Route path="ecommerce/settlements/:id" element={lazyPage(SettlementDetail, E.FINANCE)} />
        <Route path="ecommerce/drafts" element={lazyPage(Drafts, E.CREATE)} />
        <Route path="ecommerce/drafts/:id" element={<PermissionGuard permission={E.CREATE}><EditDraft /></PermissionGuard>} />
        <Route path="ecommerce/abandoned" element={lazyPage(Abandoned, E.CUSTOMERS)} />
        <Route path="ecommerce/inventory" element={lazyPage(Inventory, [PERMISSIONS.PRODUCTS.VIEW, PERMISSIONS.PRODUCTS.MANAGE, E.INVENTORY])} />
        <Route path="ecommerce/discounts" element={lazyPage(Discounts, [E.DISCOUNTS, E.VIEW, PERMISSIONS.PRODUCTS.MANAGE])} />
        <Route path="ecommerce/marketing" element={lazyPage(Marketing, [E.MARKETING, E.REPORTS, PERMISSIONS.ANALYTICS.MARKETING])} />
        <Route path={SANWATERGROUPROUTES.products.list.subPath} element={<PermissionGuard permission={catalogRead}><ProductsListPage /></PermissionGuard>} />
        <Route path={SANWATERGROUPROUTES.products.shipping.subPath} element={<PermissionGuard permission={PERMISSIONS.PRODUCTS.MANAGE}><ShippingPricesPage /></PermissionGuard>} />
        <Route path={SANWATERGROUPROUTES.products.create.subPath} element={<PermissionGuard permission={PERMISSIONS.PRODUCTS.MANAGE}><CreateProductPage /></PermissionGuard>} />
        <Route path={SANWATERGROUPROUTES.products.edit.subPath} element={<PermissionGuard permission={PERMISSIONS.PRODUCTS.MANAGE}><EditProductPage /></PermissionGuard>} />

        <Route path={SANWATERGROUPROUTES.products.families.control.subPath} element={<PermissionGuard permission={catalogRead}><FamiliesControlPage /></PermissionGuard>} />

        <Route path={SANWATERGROUPROUTES.analystics.subPath} element={<Navigate to={SANWATERGROUPROUTES.home.fullPath} replace />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="analytics/:domain" element={<BusinessReport />} />
        <Route path="attention" element={<AttentionCenter />} />
        <Route path="explore" element={<PermissionGuard permission={PERMISSIONS.ANALYTICS.EXPLORE}><SubjectExplorer /></PermissionGuard>} />
        <Route path="subjects/:type/:id" element={<React.Suspense fallback={routeFallback}><SubjectIntelligence /></React.Suspense>} />
        <Route path="applications" element={<PermissionGuard permission={PERMISSIONS.HIRING.VIEW}><ApplicationsPage /></PermissionGuard>} />

        <Route path={SANWATERGROUPROUTES.content.subPath} element={<PermissionGuard permission={[PERMISSIONS.CONTENT.VIEW,PERMISSIONS.CONTENT.MANAGE]}><Content /></PermissionGuard>} />
        <Route path={SANWATERGROUPROUTES.content.children.news.subPath} element={<PermissionGuard permission={PERMISSIONS.CONTENT.VIEW}><NewsManagementPage /></PermissionGuard>} />
        <Route path={SANWATERGROUPROUTES.content.children.news.subPath + '/create'} element={<PermissionGuard permission={PERMISSIONS.CONTENT.MANAGE}><React.Suspense fallback={routeFallback}><CreateEditNewsPage /></React.Suspense></PermissionGuard>} />
        <Route path={SANWATERGROUPROUTES.content.children.news.subPath + '/edit/:id'} element={<PermissionGuard permission={PERMISSIONS.CONTENT.MANAGE}><React.Suspense fallback={routeFallback}><CreateEditNewsPage /></React.Suspense></PermissionGuard>} />
        <Route path={SANWATERGROUPROUTES.content.children.sales.subPath} element={<PermissionGuard permission={PERMISSIONS.CONTENT.MANAGE}><EditSalesPage /></PermissionGuard>} />

        <Route path={SANWATERGROUPROUTES.settings.subPath} element={<Settings />} />
        <Route path={SANWATERGROUPROUTES.settings.children.manage_users.subPath} element={<PermissionGuard permission={PERMISSIONS.USERS.VIEW}><UserManagement /></PermissionGuard>} />
        {/* Creating a new admin account is now an authenticated, permissioned
            action (see server/src/routes/user.routes.js) — no longer public
            self-registration — so it lives inside the guarded dashboard shell. */}
        <Route path={SANWATERGROUPROUTES.auth.register.subPath} element={<PermissionGuard permission={PERMISSIONS.USERS.CREATE}><CreateAdminPage /></PermissionGuard>} />

        {/* B2B → Quotations unifies the former separate Leads and Quotations
            pages into one presentation layer (see B2BQuotationsPage). Both
            legacy paths keep resolving so bookmarked/shared links still
            land correctly; permission is either, each record's own
            actions are still gated per-kind inside the page itself. */}
        <Route path={SANWATERGROUPROUTES.quotations.subPath} element={<PermissionGuard permission={[PERMISSIONS.QUOTATIONS.VIEW, PERMISSIONS.LEADS.VIEW]}><B2BQuotationsPage /></PermissionGuard>} />
        <Route path={SANWATERGROUPROUTES.leads.subPath} element={<Navigate to={`${SANWATERGROUPROUTES.quotations.fullPath}?type=lead`} replace />} />

        <Route path={SANWATERGROUPROUTES.profile.subPath} element={<UserProfile />} />

        <Route path={SANWATERGROUPROUTES.logs.list.subPath} element={<PermissionGuard permission={PERMISSIONS.LOGS.VIEW}><ActivityLogs /></PermissionGuard>} />
        <Route path={SANWATERGROUPROUTES.hiring.list.subPath} element={<PermissionGuard permission={PERMISSIONS.HIRING.VIEW}><HiringManagement /></PermissionGuard>} />
        <Route path={SANWATERGROUPROUTES.submissions.list.subPath} element={<PermissionGuard permission={PERMISSIONS.SUBMISSIONS.VIEW}><ContactSubmissions /></PermissionGuard>} />

        </Route>
        <Route path={SANWATERGROUPROUTES.auth.login.subPath} element={<LoginPage />} />
    </Routes>
  )
}

export default SanWaterGroupMain
