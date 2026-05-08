
# AuthResponse


## Properties

Name | Type
------------ | -------------
`user` | [User](User.md)
`accessToken` | string
`refreshToken` | string
`accessTokenExpiresAt` | Date

## Example

```typescript
import type { AuthResponse } from ''

// TODO: Update the object below with actual values
const example = {
  "user": null,
  "accessToken": null,
  "refreshToken": null,
  "accessTokenExpiresAt": null,
} satisfies AuthResponse

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as AuthResponse
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


