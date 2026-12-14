import { usePermissions } from "@/hooks/usePermissions";
import { Link } from 'react-router-dom';
import { ChevronRight, History, Settings2, ShieldCheck, UserRound, UserRoundPlus } from 'lucide-react';
import { PageHeader } from '@/components/dashboard/AdminUI';
import { SANWATERGROUPROUTES as routes, commerceRoutes } from "@/configs/routes/routesConfig";
import { PERMISSIONS } from "@/configs/permissions";
import { useTranslation } from "@/lib/i18n";

export default function Settings() {
  const { t } = useTranslation();
  const { can } = usePermissions();
  const groups = [
    ['design.account', 'design.accountDescription', [[UserRound, 'admin.nav.profile', 'design.profileDescription', routes.profile.fullPath]]],
    ['design.administration', 'design.administrationDescription', [
      [ShieldCheck, 'admin.settings.managing_admins', 'design.adminsDescription', routes.settings.children.manage_users.fullPath, PERMISSIONS.USERS.VIEW],
      ...(!can(PERMISSIONS.USERS.VIEW) ? [[UserRoundPlus, 'admin.settings.add_users', 'design.adminsDescription', routes.auth.register.fullPath, PERMISSIONS.USERS.CREATE]] : []),
      [History, 'admin.nav.activity_logs', 'design.logsDescription', routes.logs.list.fullPath, PERMISSIONS.LOGS.VIEW],
    ]],
    ['commerce.ecommerce', 'design.commerceDescription', [[Settings2, 'commerce.settings', 'design.commerceSettingsDescription', commerceRoutes.settings, PERMISSIONS.ECOMMERCE.VIEW]]],
  ];
  return (
    <section>
      <PageHeader eyebrow={t('design.administration')} title={t('admin.settings.title')} description={t('design.settingsDescription')} />
      <div className="sw-settings">{groups.map(([title, description, links]) => {
        const allowed = links.filter(([, , , , permission]) => !permission || can(permission));
        return allowed.length > 0 && <SettingGroup key={title} title={t(title)} description={t(description)} links={allowed} t={t} />;
      })}</div>
    </section>
  );
}

function SettingGroup({ title, description, links, t }) {
  return <><div className="sw-settings-category"><h2>{title}</h2><p>{description}</p></div>
    <div className="sw-settings-links">{links.map(([Icon, label, detail, to]) => <Link key={to} to={to} className="sw-settings-link"><Icon aria-hidden="true" /><div><strong>{t(label)}</strong><p>{t(detail)}</p></div><ChevronRight className="rtl:rotate-180" aria-hidden="true" /></Link>)}</div></>;
}
