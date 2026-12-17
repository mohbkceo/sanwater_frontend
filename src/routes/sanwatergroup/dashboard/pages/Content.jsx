import WebsiteEditor from "./WebsiteEditor";
import { Link } from 'react-router-dom';
import { FileText, Megaphone, Plus } from 'lucide-react';
import { ActionCard, PageHeader } from '@/components/dashboard/AdminUI';
import { usePermissions } from '@/hooks/usePermissions';
import { SANWATERGROUPROUTES as routes } from "@/configs/routes/routesConfig";
import { PERMISSIONS } from "@/configs/permissions";
import { useTranslation } from "@/lib/i18n";

export default function Content() {
  const { t } = useTranslation();
  const { can } = usePermissions();
  return (
    <section>
      <PageHeader eyebrow={t('design.websiteContent')} title={t('admin.content.title')} description={t('design.contentDescription')} />
      {can(PERMISSIONS.CONTENT.MANAGE) && <WebsiteEditor />}
      <div className="sw-action-grid">
        {can(PERMISSIONS.CONTENT.VIEW) && <ActionCard icon={FileText} title={t('admin.content.news')} description={t('design.newsDescription')} to={routes.content.children.news.fullPath} action={t('design.manageNews')} tone="sw-action-card-blue">
          {can(PERMISSIONS.CONTENT.MANAGE) && <Link className="sw-text-link" to={`${routes.content.children.news.fullPath}/create`}><Plus size={15} aria-hidden="true" />{t('design.createArticle')}</Link>}
        </ActionCard>}
        {can(PERMISSIONS.CONTENT.MANAGE) && <ActionCard icon={Megaphone} title={t('admin.content.sales')} description={t('design.salesDescription')} to={routes.content.children.sales.fullPath} action={t('design.manageSales')} />}
      </div>
    </section>
  );
}
