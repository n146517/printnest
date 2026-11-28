import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { SettingsService } from '../../core/services/settings.service';

interface Page { title: string; sections: { h: string; p: string }[]; }

const PAGES: Record<string, Page> = {
  about: { title: 'About Us', sections: [
    { h: 'Who we are', p: 'Printnest.in is an online print shop built for small businesses, schools, startups and creators. We make professional printing simple: pick a product, choose your size, paper and finish, upload your artwork and place the order in minutes.' },
    { h: 'What we print', p: 'Visiting cards, flyers, brochures, banners, posters, stickers, labels, stationery, T-shirts, mugs, ID cards and more, with quantity-based pricing that rewards bulk orders.' },
    { h: 'Our promise', p: 'Clear pricing before you pay, careful artwork checks before printing, and tracked delivery across India.' }] },
  privacy: { title: 'Privacy Policy', sections: [
    { h: 'Information we collect', p: 'We collect your name, mobile number, email address, delivery and billing addresses and the artwork files you upload, only to process and deliver your orders.' },
    { h: 'How we use it', p: 'Your details are used to verify your login with a one-time password, fulfil orders, send order updates and provide support. We do not sell your personal information.' },
    { h: 'Your artwork', p: 'Uploaded files are stored privately and are visible only to you and our production team. We use them only to print your order.' },
    { h: 'Security and retention', p: 'We protect data with access controls and encrypted connections. Order records are retained as required for accounting and tax purposes. Contact us to correct or delete your account information.' }] },
  terms: { title: 'Terms & Conditions', sections: [
    { h: 'Orders', p: 'An order is confirmed once our team reviews your artwork and specifications. We may contact you if the artwork needs changes.' },
    { h: 'Artwork responsibility', p: 'You confirm that you own or have the right to print the artwork you upload. Colours on screen may differ slightly from the printed result.' },
    { h: 'Pricing and taxes', p: 'Prices are shown in INR. GST and delivery charges are added at checkout as displayed. Prices may change without notice for new orders.' },
    { h: 'Production', p: 'Custom printed items are made to order. Production starts after confirmation and timelines are estimates.' }] },
  shipping: { title: 'Shipping Policy', sections: [
    { h: 'Processing time', p: 'Most print jobs are produced in 2-4 working days after order confirmation. Large or special-finish jobs may take longer and we will let you know.' },
    { h: 'Delivery', p: 'We ship across India through trusted courier partners. Delivery usually takes 3-7 working days depending on your location. You can track your order status from My Orders.' },
    { h: 'Charges', p: 'Orders above the free-delivery amount shown at checkout ship free. A flat delivery charge applies on smaller orders.' }] },
  returns: { title: 'Return & Refund Policy', sections: [
    { h: 'Custom products', p: 'Because every item is printed specially for you, we cannot accept returns or cancellations once printing has started.' },
    { h: 'Damaged or incorrect items', p: 'If your order arrives damaged or does not match the approved specifications, contact us within 48 hours of delivery with photos. We will reprint or refund the affected items.' },
    { h: 'Cancellations and refunds', p: 'You can request cancellation before printing starts. Approved refunds are returned to the original payment method within 5-7 working days.' }] }
};

@Component({
  selector: 'app-static-page',
  template: `
  <div class="container section"><div class="page-title"><h1>{{ title() }}</h1></div>
  @if (key === 'contact') {
    <div class="grid cols-2">
      <div class="card"><h3>Get in touch</h3><dl class="kv"><dt>Phone</dt><dd><a [href]="'tel:' + s.get('contact_phone')">{{ s.get('contact_phone') }}</a></dd>
        <dt>Email</dt><dd><a [href]="'mailto:' + s.get('contact_email')">{{ s.get('contact_email') }}</a></dd>
        <dt>WhatsApp</dt><dd><a [href]="'https://wa.me/' + s.get('whatsapp')" target="_blank" rel="noopener">Chat with us</a></dd>
        <dt>Address</dt><dd>{{ s.get('contact_address') }}</dd><dt>Hours</dt><dd>Mon - Sat, 10:00 AM - 7:00 PM IST</dd></dl></div>
      <div class="card"><h3>Need a custom quote?</h3><p>For bulk orders or special finishes, email us your requirements and artwork and we will reply within one working day.</p>
        <a class="btn" [href]="'mailto:' + s.get('contact_email') + '?subject=Quote request'">Email us</a></div>
    </div>
  } @else { <div class="card prose">@for (x of page().sections; track x.h) { <h3>{{ x.h }}</h3><p>{{ x.p }}</p> }</div> }
  </div>`,
  styles: [`.prose{max-width:820px}.prose h3{margin-top:1rem}`]
})
export class StaticPageComponent {
  s = inject(SettingsService);
  key = inject(ActivatedRoute).snapshot.data['page'] as string;
  page = computed(() => PAGES[this.key] ?? { title: '', sections: [] });
  title = computed(() => this.key === 'contact' ? 'Contact Us' : this.page().title);
}
