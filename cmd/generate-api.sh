# API document path(swagger.yaml/openapi.json)
API_DOC_PATH="./openapi.json"
# API output path
API_OUTPUT_PATH="./src/services/openapis"

# Check whether the API document file exists
if [ ! -f "$API_DOC_PATH" ]; then
    echo "Error: API specification file not found at $API_DOC_PATH"
    echo "Please ensure the Swagger/OpenAPI file exists in the project root"
    exit 1
fi

# Clear the previous generated service files
rm -rf "$API_OUTPUT_PATH"

# Generate TypeScript API clients and types
# https://github.com/OpenAPITools/openapi-generator/issues/16150
openapi-generator-cli generate \
-i "$API_DOC_PATH" \
-o "$API_OUTPUT_PATH" \
-g typescript-axios \
--additional-properties=withSeparateModelsAndApi=true \
--model-package=models \
--api-package=api \
--type-mappings=Date=string \
--inline-schema-options=REFACTOR_ALLOF_INLINE_SCHEMAS=true \
--ignore-file-override ./.openapi-generator-ignore

# Check whether the generation was successful
if [ $? -eq 0 ]; then
    echo "✅ API types and services generated successfully!"
    echo "📁 Output directory: $API_OUTPUT_PATH"
else
    echo "❌ API generation failed"
    exit 1
fi
