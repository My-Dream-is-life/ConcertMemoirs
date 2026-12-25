# UserOut

返回给前端的用户信息（绝对不包含 password）。

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**id** | **number** |  | [default to undefined]
**user_name** | **string** |  | [default to undefined]
**is_active** | **boolean** |  | [default to undefined]
**created_at** | **string** |  | [default to undefined]

## Example

```typescript
import { UserOut } from './api';

const instance: UserOut = {
    id,
    user_name,
    is_active,
    created_at,
};
```

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)
