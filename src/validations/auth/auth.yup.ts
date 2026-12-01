import * as Yup from 'yup'

export const signinValidationSchema = Yup.object({
  email: Yup.string()
    .email('Invalid email address')
    .required('Email is required'),

  // Length rules are enforced when the password is set; at sign-in only require a value.
  password: Yup.string().required('Password is required'),
})
