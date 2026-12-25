# Concert Memoirs

## Packages

   - ### dependencies:

      - [Ant Design](https://ant.design/): React UI library
      - [clsx](https://www.npmjs.com/package/clsx): Construct className strings conditionally
      - [React](https://reactjs.org/): UI framework
      - [Tailwindcss](https://tailwindcss.com/): CSS

   - ### Only used in the development:

      - [TypeScript](https://www.typescriptlang.org/): Type-safe javascript
      - [Eslint](https://eslint.org/): Lint code
      - [Prettier](https://prettier.io/): Code formatter
      - [Vite](https://vitejs.dev/): Build tool

## Setup Development Environment

   - ### Prerequisites

      - Git
      - Node.js v22.14.0 or higher

   - ### Clone the Project

      ```sh
      git clone xxx/project-x
      cd project-x
      ```

   - ### Install Dependencies

      ```sh
      npm install
      ```

   - ### Run Development Server

      ```sh
      npm run dev
      ```

## Build source code

   ```bash
   npm run build
   ```

## Backend API

   - ### API Documentation Location

      - The API documentation is already located in Openapi files in the project root directory (e.g.: ./swagger.yaml or ./openapi.json).

      - No additional submodule configuration is required. You can proceed directly with type generation.

      - Use openapi toos to convert the api spec to typescript type (need JDK >11):

         ```sh
         npm run generate-api
         ```

      - Custom Input Path (If Needed)

         - If your Openapi file is not in the default path, edit the input path in cmd/generate-api.sh:

            ```sh
            # Modify INPUT_PATH in generate-api.sh
            INPUT_PATH="./your-custom-path/openapi.json"
            ```

   - ### Workflow

      - When the API documentation is updated, simply run npm run generate-api to regenerate types

      - The generated type files will be automatically updated, ensuring frontend code remains consistent with API contracts

   - ### Usage

      ```ts
      import { getAuthApi } from '@/services/apis';

      const authApi = getAuthApi();
      const { data: token } = await authApi.loginApiAuthLoginPost('demo', 'secret');
      const { data: me } = await authApi.readMeApiAuthMeGet();
      ```
