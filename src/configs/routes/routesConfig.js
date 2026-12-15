
export const mainSanWaterRoute = `/sanwater/admins/secure`
export const ABOUT = `/about`
export const PRODUCTS = `/products`
export const NEWS = `/news`
export const CONTACTSALES = `/contact-sales`
export const LEGACY_CONTACTSALES = `/contact_sales`
export const PRODUCTVIEWDETAIL = `/products/view/:serialNumber`;
export const LANDINGPRODUCT = `/products/landing_product/:serialNumber`;
export const COMPARE = `/products/compare`;
export const FAVORITES = `/favorites`;
export const AUTH = `${mainSanWaterRoute}/auth`

export const SANWATERGROUPROUTES = {
    ecommerce: { subPath: 'ecommerce', fullPath: `${mainSanWaterRoute}/ecommerce` },
    home: { subPath: '', fullPath: mainSanWaterRoute },
    analytics: { subPath: 'analytics', fullPath: `${mainSanWaterRoute}/analytics` },
    attention: { subPath: 'attention', fullPath: `${mainSanWaterRoute}/attention` },
    explore: { subPath: 'explore', fullPath: `${mainSanWaterRoute}/explore` },
    subjects: { subPath: 'subjects', fullPath: `${mainSanWaterRoute}/subjects` },
    applications: { subPath: 'applications', fullPath: `${mainSanWaterRoute}/applications` },
    users: {
        list: {
            subPath: `users`,
            fullPath: `${mainSanWaterRoute}/users`
        }
    },
    logs: {
        list: {
            subPath: `logs`,
            fullPath: `${mainSanWaterRoute}/logs`
        }
    },
    hiring: {
        list: {
            subPath: `hiring`,
            fullPath: `${mainSanWaterRoute}/hiring`
        }
    },
    submissions: {
        list: {
            subPath: `submissions`,
            fullPath: `${mainSanWaterRoute}/submissions`
        }
    },
    products: {
        shipping: {
            subPath: `products/shipping`,
            fullPath: `${mainSanWaterRoute}/products/shipping`,
        },
        list: {
            subPath: `products`,
            fullPath: `${mainSanWaterRoute}/products`
        },
        create: {
            fullPath: `${mainSanWaterRoute}/products/create`,
            subPath: `products/create`,
        },

        edit: {
            fullPath: `${mainSanWaterRoute}/products/edit`,
            subPath: `products/edit`
        },
        families: {
            control: {
                subPath: `products/families`,
                fullPath: `${mainSanWaterRoute}/products/families`,
            },
        },
    },
    analystics: {
       subPath: `analystics`,
       fullPath: `${mainSanWaterRoute}/analystics`  
    },
    profile: {
       subPath: `profile`,
       fullPath: `${mainSanWaterRoute}/profile`
    },
    quotations: {
       subPath: `quotations`,
       fullPath: `${mainSanWaterRoute}/quotations`
    },
    leads: {
       subPath: `leads`,
       fullPath: `${mainSanWaterRoute}/leads`
    },
    settings: {
       subPath: `settings`,
       fullPath: `${mainSanWaterRoute}/settings`,
       children: {
        manage_users: {
            subPath: "settings/manage_users",
            fullPath: `${mainSanWaterRoute}/settings/manage_users`
        }
       }
    },
    content: {
        subPath: `content`,
        fullPath: `${mainSanWaterRoute}/content`,

        children: {
            news: {
            subPath: `content/edit-news`,
            fullPath: `${mainSanWaterRoute}/content/edit-news`,
            },

            images: {
            subPath: `content/edit-images`,
            fullPath: `${mainSanWaterRoute}/content/edit-images`,
            },

            sales: {
            subPath: `content/edit-sales`,
            fullPath: `${mainSanWaterRoute}/content/edit-sales`,
            },
        },
        },
    auth: {
        login: {
            subPath: `auth/login`,
            fullPath: `${mainSanWaterRoute}/auth/login`
        },
        register: {
            subPath: `auth/register`,
            fullPath: `${mainSanWaterRoute}/auth/register`
        },
    }
}

const routes = SANWATERGROUPROUTES;
const commerceBase = routes.ecommerce.fullPath;
export const commerceRoutes = {
    products: `${routes.products.list.fullPath}?isEcommerce=true`,
    families: routes.products.families.control.fullPath,
    // Delivery tariffs (Nord-Ouest Express catalogue): wilayas, communes, rates.
    shipping: routes.products.shipping.fullPath,
    orders: `${commerceBase}/orders`,
    customers: `${commerceBase}/customers`,
    imports: `${commerceBase}/imports`,
    settings: `${commerceBase}/settings`,
    analytics: `${commerceBase}/analytics`,
    // Operations workspaces.
    actions: `${commerceBase}/actions`,
    confirmation: `${commerceBase}/confirmation`,
    logistics: `${commerceBase}/shipping`,
    returns: `${commerceBase}/returns`,
    settlements: `${commerceBase}/settlements`,
    drafts: `${commerceBase}/drafts`,
    abandoned: `${commerceBase}/abandoned`,
    inventory: `${commerceBase}/inventory`,
    discounts: `${commerceBase}/discounts`,
    marketing: `${commerceBase}/marketing`,
};

export const isRouteWithin = (pathname, base) => pathname === base || pathname.startsWith(`${base}/`);

export function isCommerceWorkspace(pathname) {
    return isRouteWithin(pathname, commerceBase) || isRouteWithin(pathname, routes.products.list.fullPath);
}
