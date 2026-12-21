const path = require("node:path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const MiniCssExtractPlugin = require("mini-css-extract-plugin");

module.exports = (_env, argv) => {
  const isProd = argv.mode === "production";

  return {
    entry: path.resolve(__dirname, "src/main.jsx"),
    output: {
      path: path.resolve(__dirname, "dist"),
      filename: isProd ? "assets/[name].[contenthash:8].js" : "assets/[name].js",
      chunkFilename: isProd ? "assets/[name].[contenthash:8].chunk.js" : "assets/[name].chunk.js",
      publicPath: "/",
      clean: true,
    },
    resolve: {
      extensions: [".js", ".jsx", ".json"],
      alias: {
        "@": path.resolve(__dirname, "src"),
        "@shared": path.resolve(__dirname, "../shared"),
      },
      fullySpecified: false,
    },
    module: {
      rules: [
        {
          test: /\.(js|jsx)$/,
          include: [
            path.resolve(__dirname, "src"),
            path.resolve(__dirname, "../shared"),
          ],
          use: {
            loader: "babel-loader",
            options: {
              presets: [
                ["@babel/preset-react", { runtime: "automatic" }],
              ],
            },
          },
        },
        {
          test: /\.css$/i,
          use: [
            MiniCssExtractPlugin.loader,
            "css-loader",
          ],
        },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({
        template: path.resolve(__dirname, "index.html"),
        favicon: path.resolve(__dirname, "public/favicon.svg"),
        inject: "body",
      }),
      new MiniCssExtractPlugin({
        filename: isProd ? "assets/[name].[contenthash:8].css" : "assets/[name].css",
        chunkFilename: isProd ? "assets/[name].[contenthash:8].chunk.css" : "assets/[name].chunk.css",
      }),
    ],
    devServer: {
      port: 2404,
      hot: true,
      historyApiFallback: true,
      client: {
        overlay: true,
      },
      proxy: [
        {
          context: ["/api", "/auth", "/shared-data"],
          target: "http://127.0.0.1:2405",
          changeOrigin: false,
        },
      ],
    },
    performance: {
      hints: false,
    },
    stats: "errors-warnings",
  };
};
