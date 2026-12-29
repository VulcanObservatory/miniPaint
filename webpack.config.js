var webpack = require('webpack');
var path = require('path');

module.exports = {
	entry: [
		'./src/js/main.js',
	],
	output: {
		path: path.resolve(__dirname, 'dist'),
		filename: 'bundle.js',
		//auto: lazy loaded files (e.g. AVIF encoder worker + wasm) are loaded relative to bundle.js,
		//so it works when hosted in a subfolder
		publicPath: 'auto'
	},
	resolve: {
		extensions: ['.js', '.css'],
		alias: {
			Utilities: path.resolve(__dirname, './../node_modules/'),
			//Excalidraw imports roughjs through subpaths its package exports do not map
			'roughjs/bin/rough': path.resolve(__dirname, 'node_modules/roughjs/bin/rough.js'),
			'roughjs/bin/generator': path.resolve(__dirname, 'node_modules/roughjs/bin/generator.js'),
			'roughjs/bin/math': path.resolve(__dirname, 'node_modules/roughjs/bin/math.js')
		}
	},
	module: {
		rules: [
			{
				test: /\.css$/,
				use: [
					'style-loader',
					{
						loader: 'css-loader',
						options: {url: false}
					}
				]
			},
			{
				test: /\.js$/,
				exclude: /(node_modules|bower_components)/,
				use: ['babel-loader']
			},
		]
	},
	plugins: [
		new webpack.ProvidePlugin({
            $: "jquery",
            jQuery: "jquery",
            "window.jQuery": "jquery"
		}),
		new webpack.DefinePlugin({
			VERSION: JSON.stringify(require("./package.json").version)
		}),
	],
	devtool: "cheap-module-source-map",
	devServer: {
		// host: '0.0.0.0',
		//contentBase: "./",
		static: {
			directory: path.resolve(__dirname, "./"),
			watch: {
				//smoke tests write build and results there, page would reload all the time
				ignored: ['**/node_modules/**', '**/.git/**', '**/tests/**'],
			},
		},
		devMiddleware: {
			//serve in-memory bundle at /dist/ (index.html loads dist/bundle.js)
			publicPath: '/dist/',
		},
	}
};