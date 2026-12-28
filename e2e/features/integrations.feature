Feature: Meeting links and report delivery

  Scenario: Teacher creates a Google Meet link for a class
    Given a teacher is authenticated
    And Google is connected
    And a student named "Yusuf Ali" has a class scheduled today
    When the teacher creates a Google Meet link for the class
    Then the class shows a Google Meet link

  Scenario: Teacher saves a Meet link manually
    Given a teacher is authenticated
    And a student named "Bushra Ahmed" has a class scheduled today
    When the teacher saves the Meet link "https://meet.google.com/abc-defg-hij" manually
    Then the class shows the Meet link "https://meet.google.com/abc-defg-hij"

  Scenario: Teacher sends a finalized report on WhatsApp and sees the delivery status
    Given a teacher is authenticated
    And a student named "Hamza Sheikh" has a finalized report and a parent who opted in to WhatsApp
    When the teacher sends the report for "Hamza Sheikh" to the parent via WhatsApp
    Then the delivery shows "SENT"
    When WhatsApp reports the message as "delivered"
    Then the delivery shows "DELIVERED"