const menu=document.querySelector('.menu');
menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')==='true';menu.setAttribute('aria-expanded',String(!open));document.querySelector('#main-nav').classList.toggle('open',!open)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){menu.click();menu.focus()}});
const focus = document.querySelector('.focus-areas');
const scenes = [
 ['School leadership', 'Helping school leaders put technology strategy and digital learning into practice.'],
 ['AI literacy and STEAM', 'Helping schools make thoughtful decisions about technology and build practical skills in the classroom.'],
 ['Educator development', 'Working with teachers and school leaders to put new ideas into practice.']
];

if (focus) {
 const buttons = focus.querySelectorAll('[data-slide]');
 const copy = focus.querySelector('.scene-copy');
 const heading = copy.querySelector('h3');
 const description = copy.querySelector('p');

 for (const button of buttons) {
  button.addEventListener('click', () => {
   const slide = button.dataset.slide;
   if (focus.dataset.scene === slide) return;

   focus.dataset.scene = slide;
   for (const option of buttons) {
    option.setAttribute('aria-pressed', String(option === button));
   }

   [heading.textContent, description.textContent] = scenes[Number(slide)];
   if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    copy.animate(
     [{opacity: .25, transform: 'translateY(5px)'}, {opacity: 1, transform: 'none'}],
     {duration: 270, easing: 'ease-out'}
    );
   }
  });
 }
}
const form=document.querySelector('#enquiry');
if(form){
 const type=new URLSearchParams(location.search).get('engagement');
 if(['1','2','3','4'].includes(type))form.elements.type.value=type;
 form.addEventListener('submit',e=>{
  e.preventDefault();
  const {type,org,brief}=form.elements;
  const topic=type.selectedOptions[0].textContent;
  const body='Hello Felix,\n\nI’m interested in '+topic+'.\n\nOrganisation: '+org.value+'\n\n'+brief.value+'\n\nThank you.';
  location.href='mailto:felixmalombe@gmail.com?subject='+encodeURIComponent('Engagement enquiry: '+topic)+'&body='+encodeURIComponent(body);
 });
}

const profileTabs = document.querySelector('.jumps');
if (profileTabs) {
 const tabs = [...profileTabs.querySelectorAll('a')];
 const panels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
 profileTabs.setAttribute('role', 'tablist');
 tabs.forEach((tab, index) => {
  const panel = panels[index];
  tab.id = 'tab-' + panel.id;
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', panel.id);
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', tab.id);
  panel.tabIndex = 0;
 });

 function selectTab(index, updateUrl = false) {
  tabs.forEach((tab, i) => {
   const active = i === index;
   tab.setAttribute('aria-selected', String(active));
   tab.tabIndex = active ? 0 : -1;
   panels[i].hidden = !active;
  });
  const hash = tabs[index].hash;
  if (updateUrl && location.hash !== hash) history.pushState(null, '', hash);
 }

 function selectFromUrl() {
  selectTab(Math.max(0, tabs.findIndex(tab => tab.hash === location.hash)));
 }

 tabs.forEach((tab, index) => {
  tab.addEventListener('click', event => {
   if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
   event.preventDefault();
   selectTab(index, true);
  });
  tab.addEventListener('keydown', event => {
   let next;
   switch (event.key) {
    case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
    case 'ArrowRight': next = (index + 1) % tabs.length; break;
    case 'Home': next = 0; break;
    case 'End': next = tabs.length - 1; break;
    case ' ': next = index; break;
    default: return;
   }
   event.preventDefault();
   selectTab(next, true);
   tabs[next].focus();
  });
 });
 window.addEventListener('hashchange', selectFromUrl);
 selectFromUrl();
}

const heroName = document.getElementById('hero-title');
if (heroName) {
 const header = document.querySelector('header');
 const brand = header.querySelector('.brand');
 const hero = heroName.closest('.hero');

 function syncHomeHeader() {
  const headerBottom = header.getBoundingClientRect().bottom;
  const nameBottom = heroName.getBoundingClientRect().bottom;
  const heroBottom = hero.getBoundingClientRect().bottom;
  brand.classList.toggle('is-name-visible', nameBottom <= headerBottom);
  header.classList.toggle('is-over-content', heroBottom <= headerBottom);
 }

 document.body.classList.add('home-header-follows');
 window.addEventListener('scroll', syncHomeHeader, {passive: true});
 window.addEventListener('resize', syncHomeHeader);
 window.addEventListener('pageshow', syncHomeHeader);
 syncHomeHeader();
}
