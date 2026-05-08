
# Invitation


## Properties

Name | Type
------------ | -------------
`id` | string
`orgId` | string
`email` | string
`role` | [Role](Role.md)
`expiresAt` | Date
`createdAt` | Date

## Example

```typescript
import type { Invitation } from ''

// TODO: Update the object below with actual values
const example = {
  "id": null,
  "orgId": null,
  "email": null,
  "role": null,
  "expiresAt": null,
  "createdAt": null,
} satisfies Invitation

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as Invitation
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


