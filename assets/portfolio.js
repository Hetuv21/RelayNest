// Set your actual portfolio URL here before publishing.
const portfolioURL = '';
if(portfolioURL) document.querySelectorAll('[data-portfolio]').forEach(a=>{a.href=portfolioURL;a.target='_blank';a.rel='noopener noreferrer'});
