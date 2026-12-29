import config from './../../config.js';
import Dialog_class from './../../libs/popup.js';

class Help_about_class {

	constructor() {
		this.POP = new Dialog_class();
	}

	//about
	about() {
		var email = 'www.viliusl@gmail.com';	
		
		var settings = {
			title: 'About',
			params: [
				{html: '<img style="width:200px;height:200px" class="about-logo" alt="" src="images/logo.avif" />'},
				{title: "Name:", html: '<span class="about-name">miniPaint</span>'},
				{title: "Version:", value: VERSION},
				{title: "Description:", value: "Online image editor."},
				{title: "Author:", value: 'Vilius L.'},
				{title: "Email:", html: '<a href="mailto:' + email + '">' + email + '</a>'},
				{title: "GitHub:", html: '<a href="https://github.com/viliusle/miniPaint">https://github.com/viliusle/miniPaint</a>'},
				{title: "Website:", html: '<a href="https://viliusle.github.io/miniPaint/">https://viliusle.github.io/miniPaint/</a>'},
				{title: "Build:", value: 'Observatorio do Vulcao: tema Vulcanic, header integrado, plugins, Python e costura (liblqr).'},
				{title: "Licenca:", html: '<div class="vo-license-note">'
					+ 'miniPaint: MIT, Copyright (c) Vilius L. '
					+ 'liblqr (redimensionamento por costura): LGPL-3.0, Copyright (c) 2007-2009 Carlo Baldassi. Compilada para WebAssembly e carregada como modulo separado; fontes e aviso de copyright em tools/lqr-wasm/. '
					+ 'Python roda via Pyodide (MPL-2.0); Pillow e numpy mantem suas licencas. '
					+ 'Cada biblioteca de assets mantem a licenca do item, mostrada no painel Assets.'
					+ '</div>'},
			],
		};
		this.POP.show(settings);
	}

}

export default Help_about_class;
