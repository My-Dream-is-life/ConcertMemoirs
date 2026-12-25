# UserCreate

注册时前端提交的数据。

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**user_name** | **string** | 用户名，3~50 位 | [default to undefined]
**password** | **string** | 明文密码，至少 6 位 | [default to undefined]

## Example

```typescript
import { UserCreate } from './api';

const instance: UserCreate = {
    user_name,
    password,
};
```

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)
