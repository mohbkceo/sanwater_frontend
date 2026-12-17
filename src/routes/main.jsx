import { useTranslation } from "@/lib/i18n";
import MainLayout from '@/layouts/MainLayout'
import React from 'react'
import Hero from './main/sections/Hero'
import AboutSection from './main/sections/AboutSection'
import WhyChooseUs from './main/sections/WhyChooseUs'
import Testimonials from './main/sections/Testimonials'
import DynamicProductSection from './main/sections/DynamicProductSection'
import ContactForm from '@/components/main/ContactForm'
import WhatsAppButton from '@/components/shared_uis/WhatsAppButton'


function Main() {
  const {page}=useTranslation();
  const hidden=page?.hidden||{};
  return (
    <MainLayout className={'flex font-(family-name:--font-main-font) flex-col gap-3'}>
        {!hidden.home && <Hero />}
        {!hidden.featured && <DynamicProductSection />}
        {!hidden.about && <AboutSection />}
        {!hidden.highlights && <WhyChooseUs />}
        {!hidden.reviews && <Testimonials />}
        {!hidden.contact && <ContactForm />}
        <WhatsAppButton />
    </MainLayout>
  )
}

export default Main