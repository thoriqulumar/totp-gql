const { buildSchema } = require('graphql');

const schema = buildSchema(`
  type User {
    id: Int!
    email: String!
    totpEnabled: Boolean!
  }

  type AuthPayload {
    token: String!
    user: User!
    requireTotp: Boolean!
  }

  type TotpSetupPayload {
    qrCode: String!
    secret: String!
  }

  type TotpVerifyPayload {
    success: Boolean!
    message: String!
  }

  type Query {
    me: User
  }

  type Mutation {
    register(email: String!, password: String!): AuthPayload!
    login(email: String!, password: String!): AuthPayload!
    setupTotp: TotpSetupPayload!
    verifyTotp(token: String!): TotpVerifyPayload!
    verifyTotpLogin(email: String!, token: String!): AuthPayload!
  }
`);

module.exports = schema;
